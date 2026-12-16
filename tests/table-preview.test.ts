import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {describeAt, preview} from './fixtures/document-preview.ts'
import {documentScript} from '../shared/generated/document-assets.ts'

test('a pending worksheet switch describes the cells that are still on screen', async t => {
  const bytes = await readFile(new URL('../../tests/fixtures/documents/inventory.xlsx', import.meta.url))
  const page = await preview(t, bytes, documentScript, {kind: 'spreadsheet', mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
  const selection = () => describeAt(page.locator('td').first())
  const first = await selection()
  assert.equal(first.sheet, 'Inventory')
  assert.equal(first.cells[0].address, 'A1')
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function(message) {
      Worker.prototype.postMessage = send
      window.addEventListener('continue-sheet', () => this.postMessage(message), {once: true})
    }
  })
  await page.getByRole('combobox', {name: 'Worksheet'}).selectOption('1')
  assert.deepEqual(await selection(), first)
  await page.evaluate(() => window.dispatchEvent(new Event('continue-sheet')))
  await page.getByRole('table', {name: 'Notes'}).waitFor()
  assert.equal((await selection()).sheet, 'Notes')
})
