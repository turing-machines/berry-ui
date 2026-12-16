import type {RuntimeRef} from '../../host/ui/runtime-ref.ts'
import {utf8Length} from '../../utils/utf8.ts'
import {capture, type Value} from '../../runtime/memory/value.ts'
import {isPublicationName} from '../../host/ui/publication.ts'
import {readSurface, type Surface as SurfaceReference} from '../../host/ui/surface.ts'
import {hasKeys, isObject, sameValue} from '../../utils/object.ts'
import type {UIStorage} from './storage.ts'

export type UIReceipt = {interactionId: string; executionId: string} | {refused: string}
export type UIRequest = {requestId: string; action: string; input: Value; receipt?: UIReceipt}
export type UIScope = RuntimeRef & {source: SurfaceReference}
const requestId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(value)
function receipt(value: unknown): UIReceipt {
  if (isObject(value) && (hasKeys(value, ['refused']) && typeof value.refused === 'string'
    || hasKeys(value, ['interactionId', 'executionId']) && typeof value.interactionId === 'string' && typeof value.executionId === 'string')) return value as UIReceipt
  throw new Error('Invalid UI acknowledgement; keep the pending request')
}
function request(value: unknown): UIRequest {
  if (!isObject(value) || !hasKeys(value, ['requestId', 'action', 'input', ...(value.receipt === undefined ? [] : ['receipt'])])
    || !requestId(value.requestId) || !isPublicationName(value.action)) throw new Error('Invalid saved UI request')
  const held = capture(value.input, 65536)
  return {requestId: value.requestId, action: value.action, input: held, ...(value.receipt === undefined ? {} : {receipt: receipt(value.receipt)})}
}

// Pending delivery is client state, separate from runtime admission and domain
// data. Opening/listing never submits; recovery uses the exact retained record.
export class UIOutbox {
  readonly #storage: UIStorage
  readonly #scopes: UIScope[]
  readonly #send: (command: Value, options?: {replayable: true}) => Promise<unknown>
  readonly #submitting = new Map<string, {scope: UIScope; count: number}>()
  #epoch = 0
  // The host retains queued draft writes when a virtual row's frame disappears.
  // Versions still come from the one runtime draft owner; concurrent views may
  // conflict, and a failed write never silently rebases over another editor.
  readonly #drafts = new Map<string, Promise<Value>>()
  constructor(storage: UIStorage, scope: UIScope, send: (command: Value, options?: {replayable: true}) => Promise<unknown>) {
    if (!scope.runtimeId || !Number.isSafeInteger(scope.generation) || scope.generation < 0) throw new Error('Invalid UI runtime scope')
    this.#scopes = [{...scope, source: Object.freeze({...readSurface(scope.source)})}]
    this.#storage = storage; this.#send = send
  }
  get #scope(): UIScope {return this.#scopes.at(-1)!}
  advance(source: SurfaceReference): void {
    source = Object.freeze({...readSurface(source)})
    if (source.surface !== this.#scope.source.surface || source.revision < this.#scope.source.revision) throw new Error('UI revisions must advance within one surface')
    if (source.revision !== this.#scope.source.revision) {
      this.#scopes.push({...this.#scope, source})
      for (const [name, pending] of this.#drafts) void pending.finally(() => {
        if (this.#drafts.get(name) === pending) this.#drafts.delete(name)
      }).catch(() => {})
    }
  }
  #at(source: SurfaceReference): UIScope {
    const scope = this.#scopes.find(scope => sameValue(scope.source, source))
    if (!scope) throw new Error('This document revision is not open')
    return scope
  }
  async #change(update: (items: UIRequest[]) => UIRequest[], scope = this.#scope): Promise<UIRequest[]> {
    const key = JSON.stringify([scope.runtimeId, scope.generation, scope.source.surface, scope.source.revision])
    const saved = await this.#storage.change(key, raw => {
      const data: unknown = raw === null ? [] : JSON.parse(raw)
      if (!Array.isArray(data) || data.length > 128) throw new Error('Invalid UI outbox; retained requests were not changed')
      const items = data.map(request)
      if (new Set(items.map(item => item.requestId)).size !== items.length) throw new Error('Duplicate saved UI request')
      const next = update(items), encoded = JSON.stringify(next)
      if (next.length > 128 || utf8Length(encoded) > 1048576) throw new Error('UI outbox capacity reached; inspect pending results first')
      return encoded
    })
    return JSON.parse(saved) as UIRequest[]
  }
  async list(): Promise<UIRequest[]> {
    const epoch = this.#epoch
    const pages = await Promise.all(this.#scopes.map(async scope => ({scope, items: await this.#change(items => items, scope)})))
    for (const {scope, items} of pages) if (!this.#submitting.size && epoch === this.#epoch && scope !== this.#scope && !items.length) {
      const index = this.#scopes.indexOf(scope)
      if (index >= 0) this.#scopes.splice(index, 1)
    }
    return pages.flatMap(page => page.items)
  }
  async flush(): Promise<void> {await Promise.all(this.#drafts.values()); await this.list()}
  async submit(action: string, value: Value, id: string, source = this.#scope.source): Promise<UIReceipt> {
    const scope = this.#at(source)
    if (scope !== this.#scope) throw new Error('This document revision is no longer current; nothing was sent')
    const proposed = request({requestId: id, action, input: value})
    const active = this.#submitting.get(id) ?? {scope, count: 0}
    if (active.scope !== scope) throw new Error('UI request identity belongs to another revision')
    active.count++; this.#submitting.set(id, active); this.#epoch++
    try {
      let retained = 0
      for (const prior of this.#scopes) if (prior !== scope) {
        const items = await this.#change(items => items, prior)
        if (items.some(item => item.requestId === id)) throw new Error('UI request identity belongs to another revision')
        retained += items.length
      }
      await this.#change(items => {
        const prior = items.find(item => item.requestId === id)
        if (!prior) {
          if (retained + items.length >= 128) throw new Error('UI outbox capacity reached; inspect pending results first')
          return [...items, proposed]
        }
        if (!sameValue([prior.action, prior.input], [proposed.action, proposed.input])) throw new Error('UI request identity already has different input')
        return items
      }, scope)
      return await this.retry(id)
    } finally {if (--active.count === 0) this.#submitting.delete(id)}
  }
  async #get(id: string): Promise<{item: UIRequest; scope: UIScope}> {
    for (const scope of this.#scopes) {
      const item = (await this.#change(items => items, scope)).find(item => item.requestId === id)
      if (item) return {item, scope}
    }
    throw new Error('Unknown pending UI request')
  }
  async retry(id: string): Promise<UIReceipt> {
    const {item, scope} = await this.#get(id)
    if (item.receipt) return item.receipt
    // The retained scope, identity and complete input recover the same runtime
    // receipt. Transport recovery must not create another action or retry loop.
    const result = receipt(await this.#send({operation: 'act', ...scope, action: item.action, input: item.input, requestId: item.requestId}, {replayable: true}))
    await this.#change(items => items.map(current => {
      if (current.requestId !== id) return current
      if (current.receipt && !sameValue(current.receipt, result)) throw new Error('Conflicting UI acknowledgements')
      return {...current, receipt: result}
    }), scope)
    return result
  }
  async inspect(id: string): Promise<Value> {
    const {item, scope} = await this.#get(id)
    if (!item.receipt) throw new Error('Delivery is unconfirmed; retry this request to recover its acknowledgement')
    if ('refused' in item.receipt) return item.receipt
    const result = await this.#send({operation: 'inspect', ...scope, interactionId: item.receipt.interactionId})
    if (!isObject(result) || result.interactionId !== item.receipt.interactionId || result.executionId !== item.receipt.executionId || !Object.hasOwn(result, 'outcome')
      || result.outcome !== null && (!isObject(result.outcome) || !['completed', 'failed', 'cancelled', 'deadline', 'unknown'].includes(String(result.outcome.status)) || !Object.hasOwn(result.outcome, 'content'))) throw new Error('Invalid UI result')
    return result as Value
  }
  async acknowledge(id: string): Promise<void> {
    const observed = await this.inspect(id)
    if (!isObject(observed) || !('refused' in observed) && !observed.outcome) throw new Error('UI work is pending; keep its request')
    const {scope} = await this.#get(id)
    await this.#change(items => items.filter(item => item.requestId !== id), scope)
  }
  // The HTML bridge has only these operations over its host-selected source.
  async handle(value: unknown, source = this.#scope.source): Promise<Value> {
    if (!isObject(value)) throw new Error('Invalid UI bridge request')
    const scope = this.#at(source)
    if (typeof value.name === 'string' && (
      value.operation === 'read_draft' && hasKeys(value, ['operation', 'name'])
      || value.operation === 'write_draft' && hasKeys(value, ['operation', 'name', 'version', 'value']) && Number.isSafeInteger(value.version)
      || value.operation === 'save_draft' && hasKeys(value, ['operation', 'name', 'value']))) {
      const command = capture(value, Number.MAX_SAFE_INTEGER) as Record<string, Value>, name = scope.source.revision + ':' + value.name
      if (!this.#drafts.has(name) && [...this.#drafts.keys()].filter(key => key.startsWith(scope.source.revision + ':')).length >= 32) throw new Error('UI draft key allowance exhausted')
      const previous = this.#drafts.get(name)
      if (value.operation === 'save_draft' && !previous) throw new Error('Read the UI draft before editing it')
      const result = (value.operation === 'read_draft' ? previous?.catch(() => undefined) ?? Promise.resolve() : previous ?? Promise.resolve()).then(async saved => {
        let outgoing = command
        if (command.operation === 'save_draft') {
          if (!isObject(saved) || typeof saved.version !== 'number' || !Number.isSafeInteger(saved.version)) throw new Error('Invalid UI draft version')
          outgoing = {...command, operation: 'write_draft', version: saved.version}
        }
        return capture(await this.#send({...outgoing, ...scope}), Number.MAX_SAFE_INTEGER)
      })
      this.#drafts.set(name, result)
      return result
    }
    if (value.operation === 'history' && hasKeys(value, ['operation'], ['before', 'after'])
      && [value.before, value.after].every(cursor => cursor === undefined || Number.isSafeInteger(cursor) && Number(cursor) >= 0))
      return capture(await this.#send({...capture(value, Number.MAX_SAFE_INTEGER) as Record<string, Value>, ...scope}), Number.MAX_SAFE_INTEGER)
    if (value.operation === 'interactions' && hasKeys(value, ['operation', 'after']) && typeof value.after === 'string'
      || value.operation === 'inspect_interaction' && hasKeys(value, ['operation', 'interactionId']) && typeof value.interactionId === 'string') {
      const command = {...capture(value, Number.MAX_SAFE_INTEGER) as Record<string, Value>, ...(value.operation === 'inspect_interaction' ? {operation: 'inspect'} : {})}
      return capture(await this.#send({...command, ...scope}), Number.MAX_SAFE_INTEGER)
    }
    if (value.operation === 'pending' && hasKeys(value, ['operation'])) return this.list()
    if (value.operation === 'submit' && hasKeys(value, ['operation', 'action', 'input', 'requestId'])) {
      const item = request({action: value.action, input: value.input, requestId: value.requestId})
      return this.submit(item.action, item.input, item.requestId, source)
    }
    if (hasKeys(value, ['operation', 'requestId']) && requestId(value.requestId)) {
      if (value.operation === 'retry') return this.retry(value.requestId)
      if (value.operation === 'inspect') return this.inspect(value.requestId)
      if (value.operation === 'acknowledge') { await this.acknowledge(value.requestId); return {acknowledged: true} }
    }
    throw new Error('Unknown UI bridge operation')
  }
}
