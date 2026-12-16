import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {bundleClient} from './fixtures/client-bundle.ts'

test('shared selects size every label and keep the complete list through selection and reopening', async t => {
  const script = await bundleClient(import.meta.dirname, '../renderers/package-lock.json', `
    import React, {useState} from 'react'
    import {createRoot} from 'react-dom/client'
    import {View} from 'react-native'
    import {StyleProvider} from '../shared/ui/style'
    import {Select} from '../shared/platform/select'
    function Example() {
      const [value, change] = useState('0')
      const options = ['iiiiiiiiiiiiiiiiiiiiiiii', 'WWWWWWWWWW', ...Array.from({length: 30}, (_, i) => 'Choice ' + i)]
        .map((name, i) => ({name, value: String(i), group: i < 16 ? 'First group' : 'Second group'}))
      return <View style={{width: '100%', gap: 12}}><Select label="Choice" value={value} change={change} options={options} /></View>
    }
    createRoot(document.querySelector('#root')).render(<StyleProvider><Example /></StyleProvider>)
  `)
  const browser = await chromium.launch({channel: 'chromium', headless: true})
  t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 1200, height: 700}})
  await page.route('https://select.test/', route => route.fulfill({contentType: 'text/html', body:
    '<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%}#root{display:flex}</style><div id="root"></div>'}))
  await page.goto('https://select.test/')
  await page.addScriptTag({content: script.outputFiles[0]!.text})
  const select = page.getByRole('combobox', {name: 'Choice', exact: true})
  await select.waitFor()
  const metrics = () => select.evaluate(element => {
    const input = element as HTMLSelectElement, style = getComputedStyle(input)
    const context = document.createElement('canvas').getContext('2d')!
    context.font = style.font
    return {width: input.getBoundingClientRect().width, widest: Math.max(...Array.from(input.options, option => context.measureText(option.text).width))}
  })
  const initial = await t.waitFor(async () => {
    const size = await metrics()
    assert.ok(size.width >= size.widest * 1.3 && size.width < size.widest * 1.3 + 64, JSON.stringify(size))
    return size
  }, {timeout: 5000})
  const values = await select.locator('option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value))
  for (const value of ['15', '31', '0']) {
    await select.selectOption(value)
    await select.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    assert.deepEqual(await select.locator('option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value)), values)
    assert.ok(Math.abs((await metrics()).width - initial.width) < 1, 'Selection cannot resize the control or truncate its options')
  }
  await page.setViewportSize({width: 160, height: 700})
  await page.waitForFunction(() => document.querySelector('select')!.getBoundingClientRect().width <= innerWidth)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'A narrow container caps the content width')
})
