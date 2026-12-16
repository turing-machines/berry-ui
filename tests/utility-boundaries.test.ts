import {test} from 'node:test'
import assert from 'node:assert/strict'
import {UIOutbox} from '../shared/ui-outbox.ts'
import type {Value} from '../../runtime/memory/value.ts'

test('UI admission rejects an accessor without evaluating or dispatching it', async () => {
  let reads = 0, writes = 0, sends = 0
  let saved: string | null = null
  const value = Object.defineProperty({}, 'value', {enumerable: true, get() {reads++; return 'effect'}})
  const box = new UIOutbox({change: async (_key, update) => {writes++; saved = update(saved); return saved}},
    {runtimeId: 'controlled', generation: 0, source: {surface: `surface:${'a'.repeat(64)}`, revision: 1}},
    async () => {sends++; return {interactionId: 'one', executionId: 'one'}})
  await assert.rejects(box.submit('save', value as Value, 'one'), /data property/)
  assert.deepEqual({reads, writes, sends}, {reads: 0, writes: 0, sends: 0})
})
