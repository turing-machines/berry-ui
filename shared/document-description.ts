import {readSelectors, readView, readObservationPeriod, type ObservationPeriod, type Selector} from '../../adapters/content/annotation.ts'
import type {Value} from '../../runtime/memory/value.ts'
import {hasKeys, isObject} from '../../utils/object.ts'

// The renderer describes its representation. Only the host supplies the source.
// This contract is shared by passive decoders and live application documents.
export type DocumentSelection = Readonly<{selectors: readonly Selector[]; view: Value; observed: ObservationPeriod}>
export type DocumentArea = Readonly<{x: number; y: number; width: number; height: number}>
export const documentDescriptionLimits = {milliseconds: 2000, pending: 16} as const
export function readDocumentSelection(value: unknown): DocumentSelection {
  if (!isObject(value) || !hasKeys(value, ['selectors', 'view', 'observed'])) throw new Error('Invalid document selection')
  return {selectors: readSelectors(value.selectors), view: readView(value.view), observed: readObservationPeriod(value.observed)}
}
export function readDocumentArea(value: unknown): DocumentArea {
  if (!isObject(value) || !hasKeys(value, ['x', 'y', 'width', 'height'])
    || !['x', 'y', 'width', 'height'].every(key => typeof value[key] === 'number' && Number.isFinite(value[key]))
    || Number(value.width) <= 0 || Number(value.height) <= 0) throw new Error('Invalid document area')
  return value as DocumentArea
}

// One decoder owns requests and direct text selections. Closing it fences late
// replies from either caller.
export class DocumentDescription {
  readonly #describe: (area: DocumentArea, signal: AbortSignal) => Omit<DocumentSelection, 'observed'> | Promise<Omit<DocumentSelection, 'observed'>>
  readonly #send: (value: Record<string, unknown>) => void
  readonly #lifetime = new AbortController()
  readonly #pending = new Set<number>()
  constructor(describe: (area: DocumentArea, signal: AbortSignal) => Omit<DocumentSelection, 'observed'> | Promise<Omit<DocumentSelection, 'observed'>>, send: (value: Record<string, unknown>) => void) {
    this.#describe = describe; this.#send = send
  }
  async describe(area: DocumentArea): Promise<DocumentSelection> {
    const signal = AbortSignal.any([this.#lifetime.signal, AbortSignal.timeout(documentDescriptionLimits.milliseconds)])
    signal.throwIfAborted()
    area = readDocumentArea(area)
    const result = Promise.withResolvers<DocumentSelection>()
    const cancel = () => result.reject(signal.reason)
    signal.addEventListener('abort', cancel, {once: true})
    const startedAt = new Date().toISOString()
    void Promise.resolve().then(() => {signal.throwIfAborted(); return this.#describe(area, signal)}).then(value => {
      signal.throwIfAborted()
      return readDocumentSelection({...value, observed: {startedAt, completedAt: new Date().toISOString()}})
    }).then(result.resolve, result.reject)
    return result.promise.finally(() => signal.removeEventListener('abort', cancel))
  }
  receive(value: Readonly<Record<string, unknown>>): boolean {
    if (value.status !== 'describe') return false
    const id = Number(value.id)
    if (this.#lifetime.signal.aborted || !Number.isSafeInteger(value.id) || id < 1 || this.#pending.has(id)) return true
    if (this.#pending.size >= documentDescriptionLimits.pending) {this.#send({status: 'description', id, error: 'Too many pending document requests'}); return true}
    this.#pending.add(id)
    void this.describe(value.area as DocumentArea).then(selection => {
      if (!this.#lifetime.signal.aborted) this.#send({status: 'description', id, selection})
    }, error => {
      if (!this.#lifetime.signal.aborted) this.#send({status: 'description', id, error: error instanceof Error ? error.message : String(error)})
    }).finally(() => this.#pending.delete(id))
    return true
  }
  close(): void {this.#lifetime.abort()}
}
