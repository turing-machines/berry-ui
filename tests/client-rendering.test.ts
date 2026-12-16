import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diffLines} from '../shared/rendering.ts'

test('line diffs reconstruct both exact sources, including endings, empty files and bounded replacements', () => {
  const examples: readonly [string | null, string][] = [[null, 'new\n'], ['', ''], ['a\nb\nc\n', 'a\nx\nc\n'], ['a\r\n🍓\r\n', 'a\n🍓\n'], ['a\n', 'a'], ['remove\n', ''], ['same', 'same'], ['\n'.repeat(1000), 'x\n'.repeat(1000)]]
  for (const [before, after] of examples) {
    const rows = diffLines(before, after)
    assert.equal(rows.filter(row => row.kind !== 'added').map(row => row.text).join(''), before ?? '')
    assert.equal(rows.filter(row => row.kind !== 'removed').map(row => row.text).join(''), after)
    assert.deepEqual(rows.flatMap(row => row.old === undefined ? [] : [row.old]), Array.from({length: rows.filter(row => row.old !== undefined).length}, (_, i) => i + 1))
    assert.deepEqual(rows.flatMap(row => row.next === undefined ? [] : [row.next]), Array.from({length: rows.filter(row => row.next !== undefined).length}, (_, i) => i + 1))
  }
})
