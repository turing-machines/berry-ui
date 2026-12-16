import assert from 'node:assert/strict'
import {test} from 'node:test'
import {chromium} from 'playwright-core'
import {catalog} from '../host/json-render/catalog.ts'
import {jsonRenderPreviewFiles} from '../host/json-render/html.ts'

test('a document cannot hide a child action inside a leaf', () => {
  const {id: catalogId, version: catalogVersion} = catalog.descriptor
  const read = (insideText: boolean) => catalog.readDocument(Buffer.from(JSON.stringify({
    catalogId, catalogVersion, spec: {root: 'card', state: {}, elements: {
      card: {type: 'Card', props: {}, children: insideText ? ['summary'] : ['summary', 'approve']},
      summary: {type: 'Text', props: {text: 'Invoice'}, children: insideText ? ['approve'] : []},
      approve: {type: 'Button', props: {label: 'Approve'},
        on: {press: {action: 'submit', params: {action: 'approve', input: {}}}}},
    }},
  })))
  assert.deepEqual(read(false).actions, ['approve'])
  assert.throws(() => read(true), /Text.*summary.*no default slot.*approve/)
})

test('installed catalog describes packages and account connections without operator controls', {timeout: 30000}, async t => {
  const {descriptor} = catalog
  const {spec, actions} = catalog.readDocument(Buffer.from(JSON.stringify({
    catalogId: descriptor.id, catalogVersion: descriptor.version,
    spec: {root: 'root', state: {}, elements: {
      root: {type: 'Card', props: {title: 'Tools'}, children: ['pkg', 'account']},
      pkg: {type: 'Package', props: {target: {package: 'Example', revision: '1'}}},
      account: {type: 'Authorization', props: {target: {resource: 'Mail'}}},
    }},
  })))
  assert.deepEqual(actions, [])
  const {files} = jsonRenderPreviewFiles(catalog)
  const browser = await chromium.launch({channel: 'chromium', headless: true})
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('https://preview.test/**', route => {
    const path = new URL(route.request().url()).pathname
    const file = files.find(item => item.path === path)
    if (file) return route.fulfill({contentType: file.mimeType, body: file.bytes})
    if (path === '/api/client.js') return route.fulfill({contentType: 'text/javascript', body: ''})
    return route.abort()
  })
  await page.goto('https://preview.test/index.html')
  await page.evaluate(json => window.postMessage({protocol: 'berry.ui.preview/1', spec: JSON.parse(json)}, location.origin), JSON.stringify(spec))
  const pkg = page.getByTestId('catalog-package'), account = page.getByTestId('catalog-authorization')
  await pkg.getByText('Example', {exact: true}).waitFor()
  await pkg.getByText('Revision 1. Install with berry install.', {exact: true}).waitFor()
  await account.getByText('Mail', {exact: true}).waitFor()
  await account.getByText('Manage this connection in Connected Accounts.', {exact: true}).waitFor()
  assert.equal(await page.locator('#ui-root button, #ui-root input, #ui-root [role=button]').count(), 0)
  assert.deepEqual(errors, [])
})
