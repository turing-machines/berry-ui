import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bundleClient} from './fixtures/client-bundle.ts'
import {chromium} from 'playwright-core'

test('appearance keeps the old browser frame until the mounted document confirms the latest theme', {timeout: 30000}, async t => {
  const script = await bundleClient(import.meta.dirname, '../renderers/package-lock.json', `
    import React, {useLayoutEffect, useState} from 'react'
    import {createRoot} from 'react-dom/client'
    import {ThemeStyles, usePresentedAppearance} from '../shared/platform/theme-styles'
    import {resolveStyle} from '../shared/ui/styles'
    function App() {
      const [theme, choose] = useState('light')
      const shown = usePresentedAppearance({...resolveStyle('berry', theme, 'web'), reducedMotion: false})
      useLayoutEffect(() => {
        window.choose = choose
        document.querySelector('#document').dataset.appearancePending = String(shown.theme !== 'light')
      }, [shown.theme])
      return <><ThemeStyles style={shown}/><main id="document" data-appearance-pending="false">Document</main></>
    }
    createRoot(document.querySelector('#root')).render(<App/>)
  `)
  const browser = await chromium.launch({headless: true, channel: 'chromium'})
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent('<!doctype html><div id="root"></div>')
  await page.addScriptTag({content: script.outputFiles[0]!.text})
  await page.waitForFunction(() => Reflect.has(window, 'choose'))
  await page.evaluate(() => Reflect.get(window, 'choose')('dark'))
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#document')?.dataset.appearancePending === 'true')
  const retained = await page.evaluate(async () => {
    await new Promise<void>(resolve => {let frames = 0; const next = () => ++frames === 3 ? resolve() : requestAnimationFrame(next); requestAnimationFrame(next)})
    return {active: !!document.activeViewTransition, scheme: getComputedStyle(document.documentElement).colorScheme}
  })
  assert.deepEqual(retained, {active: true, scheme: 'dark'})
  await page.evaluate(() => {document.querySelector<HTMLElement>('#document')!.dataset.appearancePending = 'false'})
  await page.waitForFunction(() => !document.activeViewTransition)
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
})
