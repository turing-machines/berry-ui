import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Preference} from '../shared/preference.ts'

test('preferences survive view replacement and share one ordered persistence lifetime', async () => {
  const restored = Promise.withResolvers<string | null>(), saved = Promise.withResolvers<void>()
  const writes: string[] = []
  let reads = 0
  const storage = {read: async () => {reads++; return restored.promise}, write: async (_key: string, value: string) => {
    writes.push(value)
    if (writes.length === 1) await saved.promise
  }}
  const first = Preference.of(storage, 'dock-width'), loading = first.load()
  const second = Preference.of(storage, 'dock-width')
  assert.equal(second, first)
  void second.load()
  first.choose('440')
  second.choose('560')
  restored.resolve('320')
  await loading
  assert.equal(second.snapshot().value, '560', 'A late restore cannot replace a choice made while it loaded')
  assert.deepEqual(writes, ['440'], 'Consumers cannot race independent write queues')
  saved.resolve()
  await saved.promise
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(writes, ['440', '560'])
  const reopened = Preference.of(storage, 'dock-width')
  assert.equal(reopened.snapshot().ready, true)
  assert.equal(reopened.snapshot().value, '560', 'A new view starts with its retained geometry')
  await reopened.load()
  assert.equal(reads, 1)
  const another = Preference.of({...storage}, 'dock-width')
  assert.equal(another.snapshot().ready, false, 'A different storage authority cannot inherit another preference')
})

test('a failed preference write leaves the chosen value visible and a later choice recovers', async () => {
  const storage = {read: async () => 'system', write: async (_key: string, value: string) => {
    if (value === 'dark') throw new Error('Unavailable storage')
  }}
  const preference = Preference.of(storage, 'appearance')
  await preference.load()
  preference.choose('dark')
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(preference.snapshot(), {value: 'dark', ready: true, error: 'write'})
  preference.choose('light')
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(preference.snapshot(), {value: 'light', ready: true})
})
