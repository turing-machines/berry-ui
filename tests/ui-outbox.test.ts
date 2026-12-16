import type {UIStorage} from '../shared/storage.ts'
import type {Value} from '../../runtime/memory/value.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {UIOutbox, type UIScope} from '../shared/ui-outbox.ts'
import {actionFeedback} from '../shared/html.ts'

test('interface feedback describes outcomes without rendering the transport envelope', () => {
  assert.equal(actionFeedback({outcome:null}),'Working…')
  assert.equal(actionFeedback({outcome:{status:'completed'}}),'Done')
  for(const status of ['failed','unknown','deadline','cancelled']) {
    const result={interactionId:'ui:internal',outcome:{status,content:{error:'internal provider stack'}}}
    assert.doesNotMatch(actionFeedback(result),/ui:internal|provider stack|Done/)
  }
  assert.doesNotMatch(actionFeedback({refused:'internal authority diagnostic'}),/internal authority diagnostic|Done/)
})

class Storage implements UIStorage {
  readonly values = new Map<string, string>()
  fault: 'before' | 'after' | undefined
  async change(key: string, update: (saved: string | null) => string): Promise<string> {
    const next = update(this.values.get(key) ?? null)
    if (this.fault === 'before') throw new Error('Storage unavailable')
    this.values.set(key, next)
    if (this.fault === 'after') throw new Error('Storage acknowledgement lost')
    return next
  }
}
const scope: UIScope = {runtimeId: 'runtime', generation: 0, source: {surface: `surface:${'a'.repeat(64)}`, revision: 1}}
const receipt = {interactionId: 'ui:one', executionId: 'execution:one'}

test('client retention precedes dispatch, and failed storage acknowledgements never send work', async () => {
  for (const fault of ['before', 'after'] as const) {
    const storage = new Storage(); storage.fault = fault
    let calls = 0
    const box = new UIOutbox(storage, scope, async () => {calls++; return receipt})
    await assert.rejects(box.submit('ui.send', 'original', 'one'), /Storage/)
    assert.equal(calls, 0)
    storage.fault = undefined
    const reopened = new UIOutbox(storage, scope, async command => {
      assert.equal((command as {action: string}).action, 'ui.send')
      calls++; return receipt
    })
    assert.equal((await reopened.list()).length, fault === 'before' ? 0 : 1)
    assert.equal(calls, 0, 'Reading retained requests is inert')
    if (fault === 'after') { assert.deepEqual(await reopened.retry('one'), receipt); assert.equal(calls, 1) }
  }
})

test('a request being retained cannot be reused by a newer document revision',async()=>{
  const storage=new Storage(),retaining=Promise.withResolvers<void>(),entered=Promise.withResolvers<void>()
  let first=true
  const box=new UIOutbox({change:async(key,update)=>{
    if(first){first=false;entered.resolve();await retaining.promise}
    return storage.change(key,update)
  }},scope,async()=>receipt)
  const submitted=box.submit('save','original','racing')
  await entered.promise
  box.advance({...scope.source,revision:2})
  await assert.rejects(box.submit('save','replacement','racing'),/another revision/)
  assert.deepEqual(await box.list(),[])
  retaining.resolve();assert.deepEqual(await submitted,receipt)
  assert.equal((await box.list())[0]!.input,'original')
})

test('lost client receipt write retains original input, and parallel views do not replace pending records', async () => {
  const storage = new Storage(), sent: Value[] = []
  const send = async (command: Value) => {sent.push(command); storage.fault = 'before'; return receipt}
  const box = new UIOutbox(storage, scope, send)
  await assert.rejects(box.submit('save', {b: 2, a: 1}, 'one'), /Storage/)
  storage.fault = undefined
  assert.deepEqual(await box.list(), [{requestId: 'one', action: 'save', input: {a: 1, b: 2}}])
  const other = new UIOutbox(storage, scope, async command => {sent.push(command); return receipt})
  await assert.rejects(other.submit('save', 'changed', 'one'), /different input/)
  await other.submit('save', {a: 1, b: 2}, 'one')
  assert.deepEqual(sent[0], sent[1])
  await Promise.all([other.submit('save', 'same', 'two'), new UIOutbox(storage, scope, async () => receipt).submit('save', 'same', 'three')])
  assert.deepEqual((await other.list()).map(item => item.requestId), ['one', 'two', 'three'])
})

test('a pending request belongs to its original runtime, generation and document revision', async () => {
  const storage = new Storage(), offline = async () => {throw new Error('Offline')}
  const box = new UIOutbox(storage, scope, offline)
  await assert.rejects(box.submit('save', 'old', 'one'), /Offline/)
  for (const changed of [{...scope, generation: scope.generation + 1}, {...scope, runtimeId: 'different'},
    {...scope, source: {...scope.source, revision: scope.source.revision + 1}}])
    assert.deepEqual(await new UIOutbox(storage, changed, offline).list(), [])
  await assert.rejects(box.handle({operation: 'submit', requestId: 'one', action: 'save', input: 'old', source: scope.source}), /Unknown/)
})

test('refusals, unknown outcomes and pending work remain distinct and cannot be silently discarded', async () => {
  const storage = new Storage(); let dispatches = 0; let response: unknown = {refused: 'Allowance exhausted'}
  const box = new UIOutbox(storage, scope, async () => {dispatches++; return response})
  await box.submit('save', 'x', 'refused')
  assert.deepEqual(await box.retry('refused'), response)
  assert.equal(dispatches, 1)
  await box.acknowledge('refused')
  response = {error: 'Unknown failure'}
  await assert.rejects(box.submit('save', 'y', 'uncertain'), /Invalid UI acknowledgement/)
  await assert.rejects(box.acknowledge('uncertain'), /unconfirmed/)
  response = receipt
  await box.retry('uncertain')
  response = {...receipt, outcome: null}
  await assert.rejects(box.acknowledge('uncertain'), /pending/)
  response = {...receipt, outcome: {}}
  await assert.rejects(box.acknowledge('uncertain'), /Invalid UI result/)
  response = {...receipt, outcome: {status: 'failed', content: {error: 'Handler failed'}}}
  await box.acknowledge('uncertain')
  assert.deepEqual(await box.list(), [])
  const before = dispatches
  await assert.rejects(box.submit('save', Number.NaN, 'invalid'), /JSON/)
  await assert.rejects(box.submit('save', 'x'.repeat(65537), 'large'), /byte limit/)
  assert.equal(dispatches, before)
})

test('recorded deadline and unknown execution outcomes can be observed without replaying their work', async () => {
  for (const status of ['deadline', 'unknown']) {
    let dispatches = 0
    const box = new UIOutbox(new Storage(), scope, async value => {
      if ((value as {operation: string}).operation === 'act') {dispatches++; return receipt}
      return {...receipt, outcome: {status, content: 'Retained execution diagnostic'}}
    })
    await box.submit('save', 'original', 'one')
    assert.equal((await box.inspect('one') as any).outcome.status, status)
    await box.retry('one')
    assert.equal(dispatches, 1)
    await box.acknowledge('one')
    assert.deepEqual(await box.list(), [])
  }
})
