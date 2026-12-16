import {fileURLToPath} from 'node:url'
import type {TestContext} from 'node:test'
import {chromium, type Locator} from 'playwright-core'
import {fileDocument} from '../../shared/file-document.ts'

export async function preview(t: TestContext, bytes: Uint8Array, script: string, input: Omit<Parameters<typeof fileDocument>[0], 'bytes' | 'channel'>) {
  const browser = await chromium.launch({channel: 'chromium', headless: true})
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.route('https://document.test/', route => route.fulfill({contentType: 'text/html',
    body: fileDocument({...input, channel: 'document', bytes: bytes.length}, {url: '/reader.js'})}))
  await page.route('https://document.test/reader.js', route => route.fulfill({contentType: 'application/javascript',
    path: fileURLToPath(new URL('../../host/dist/' + script, import.meta.url))}))
  await page.addInitScript(source => {
    const bytes = Uint8Array.from(source)
    window.addEventListener('message', ({data}) => {
      if (data?.channel !== 'document') return
      if (data.status === 'read') window.postMessage({channel: data.channel, status: 'bytes', id: data.id,
        bytes: bytes.slice(data.offset, data.offset + data.length).buffer}, '*')
      if (data.status === 'description') document.body.dataset.description = JSON.stringify(data)
    })
  }, [...bytes])
  await page.goto('https://document.test/')
  return page
}

export async function describeAt(locator: Locator) {
  await locator.evaluate(node => {
    delete document.body.dataset.description
    const {x, y} = node.getBoundingClientRect()
    window.postMessage({channel: 'document', status: 'describe', id: 1, area: {x: x + 1, y: y + 1, width: 1, height: 1}}, '*')
  })
  const response = await locator.page().waitForFunction(() => document.body.dataset.description)
  const {selection, error} = JSON.parse(await response.jsonValue() as string)
  if (error) throw new Error(error)
  return selection.view
}
