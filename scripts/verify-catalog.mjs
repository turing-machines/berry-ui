import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {groups} from '../catalog/specimens.mjs'

const [address] = process.argv.slice(2)
if (!address) throw new Error('Pass the URL of the built component catalog')

// A painted control can still be inert. Exercise each kind of interaction
// through the public page, then observe the result the visitor would see.
async function interact(name, frame, page) {
  const role = (kind, name) => frame.getByRole(kind, {name, exact: true})
  const button = name => role('button', name)
  const text = value => frame.getByText(value, {exact: true})
  switch (name) {
    case 'Input': case 'Textarea': {
      const field = frame.getByRole('textbox')
      await field.fill('Review Thursday')
      await page.getByRole('button', {name: 'Contract'}).click()
      await page.getByRole('button', {name: 'Preview', exact: true}).click()
      assert.equal(await field.inputValue(), 'Review Thursday')
      break
    }
    case 'Checkbox': case 'Switch': {
      const input = frame.getByRole(name.toLowerCase())
      assert.equal(await input.isChecked(), true)
      await input.click()
      assert.equal(await input.isChecked(), false)
      break
    }
    case 'Slider': {
      const slider = frame.getByRole('slider')
      await slider.press('ArrowRight')
      assert.equal(await slider.getAttribute('aria-valuenow'), '76')
      break
    }
    case 'Select':
      await frame.getByRole('combobox').click()
      await role('option', 'High').click()
      assert.equal(await frame.getByRole('combobox').textContent(), 'High')
      break
    case 'Radio': case 'ToggleGroup': {
      const radio = role('radio', name === 'Radio' ? 'Private' : 'Activity')
      await radio.click()
      assert.equal(await radio.isChecked(), true)
      break
    }
    case 'Toggle':
      await button('Pin to overview').click()
      assert.equal(await button('Pin to overview').getAttribute('aria-pressed'), 'false')
      break
    case 'Tabs': case 'DropdownMenu': case 'ButtonGroup':
      if (name === 'DropdownMenu') await button('Change view').click()
      await role({Tabs: 'tab', DropdownMenu: 'menuitem', ButtonGroup: 'button'}[name], 'Activity').click()
      await text('Alex submitted the latest revision.').waitFor()
      break
    case 'Button':
      await button('Approve changes').click()
      await text('Changes approved.').waitFor()
      assert.ok(await button('Approve changes').isDisabled())
      await page.getByLabel('Appearance').selectOption('light')
      assert.ok(await button('Approve changes').isDisabled())
      await page.getByRole('button', {name: 'Reset example'}).click()
      await frame.getByRole('button', {name: 'Approve changes', disabled: false}).waitFor()
      break
    case 'Link':
      await role('link', 'View the report').click()
      await text('Release report · All four checks passed.').waitFor()
      break
    case 'Pagination':
      await role('link', 'Go to next page').click()
      assert.equal(await role('link', '3').getAttribute('aria-current'), 'page')
      break
    case 'Dialog': case 'Drawer':
      for (let i = 0; i < 2; i++) {
        await button('Open ' + name.toLowerCase()).click()
        await frame.getByRole('dialog').getByRole('button', {name: 'Done'}).click()
        await frame.getByRole('dialog').waitFor({state: 'hidden'})
      }
      break
    case 'Accordion':
      await button('Build artifacts').click()
      await text('The report and original files are available to reviewers.').waitFor()
      break
    case 'Collapsible':
      await button('Review notes').click()
      await text('Engineering').waitFor({state: 'hidden'})
      await button('Review notes').click()
      await text('Engineering').waitFor()
      break
    case 'Carousel':
      await button('Next slide').click()
      await button('Previous slide').click()
      break
    case 'Tooltip':
      await text('Processing time').hover()
      await frame.getByRole('tooltip').waitFor()
      break
    case 'Popover':
      await button('Review details').click()
      await text('Updated by the design team').waitFor()
      break
    case 'Setting':
      await button('Weekly').click()
      await frame.getByRole('button', {name: 'Weekly', pressed: true}).waitFor()
      break
    case 'Connector':
      await button('Connect').click()
      await text('Sample account').waitFor()
      assert.equal(await button('Account actions').count(), 0)
      await button('Revoke runtime access').click()
      await button('Allow on this runtime').click()
      await button('Disconnect').click()
      await button('Connect').waitFor()
      break
    case 'ReferenceChip':
      await button('Open Design review').click()
      await frame.getByRole('dialog', {name: 'Design review'}).getByRole('button', {name: 'Close'}).click()
      await frame.getByRole('dialog').waitFor({state: 'hidden'})
      break
  }
}

const browser = await chromium.launch({channel: 'chromium'})
try {
  const page = await browser.newPage({viewport: {width: 360, height: 760}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {if (response.status() >= 400) errors.push(response.url() + ' ' + response.status())})
  page.setDefaultTimeout(10000)
  await page.goto(address)
  await page.getByRole('heading', {name: 'Component library'}).waitFor()
  await page.getByLabel('Search components').fill('Table')
  await page.getByRole('link', {name: 'Table Content'}).click()
  await page.frameLocator('iframe').getByText('Accessibility').waitFor()
  await page.getByRole('button', {name: 'Contract'}).click()
  assert.ok(JSON.parse(await page.locator('.contract pre').textContent()).properties.rows)
  await page.getByRole('button', {name: 'Example JSON'}).click()
  assert.equal(JSON.parse(await page.locator('.inspector pre').textContent()).elements.main.type, 'Table')
  await page.goBack()
  await page.getByRole('link', {name: /Chat with files/}).click()
  const message = page.getByRole('textbox', {name: 'Message'})
  const send = page.getByRole('button', {name: 'Send', exact: true})
  assert.equal(await send.count(), 0)
  assert.equal(await page.getByRole('button', {name: 'Stop response'}).count(), 0)
  await message.fill('Review Thursday’s invoice')
  const appearance = page.getByLabel('Appearance')
  await appearance.selectOption('light')
  const background = () => page.locator('.catalog').evaluate(el => getComputedStyle(el).backgroundColor)
  const light = await background()
  await appearance.selectOption('dark')
  assert.notEqual(await background(), light)
  await page.getByLabel('Style', {exact: true}).selectOption('operations')
  assert.equal(await message.inputValue(), 'Review Thursday’s invoice')
  await message.press('Enter')
  assert.equal(await page.getByRole('log').textContent(), 'Review Thursday’s invoice')
  const file = {name: 'invoice.txt', mimeType: 'text/plain', buffer: Buffer.from('INV-42')}
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles(file)
  await page.getByRole('button', {name: 'Remove invoice.txt'}).click()
  assert.equal(await send.count(), 0)

  // Exercise actual browser decoders and the same original before and after send.
  const fixture = path => readFile(new URL('../../tests/fixtures/' + path, import.meta.url))
  const wav = Buffer.alloc(204)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24)
  wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(160, 40)
  const binary = {name: 'original.unknown', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 255, 37, 0])}
  const files = [file, {name: 'sample.png', mimeType: 'image/png', buffer: await readFile(new URL('../shared/assets/icon.png', import.meta.url))},
    {name: 'clip.mp4', mimeType: 'video/mp4', buffer: await fixture('attachment.mp4')},
    {name: 'tone.wav', mimeType: 'audio/wav', buffer: wav},
    {name: 'report.pdf', mimeType: 'application/pdf', buffer: await fixture('documents/pages.pdf')}, binary]
  await picker.setInputFiles(files)
  const strip = page.getByTestId('composer-attachments')
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-testid=composer-attachments]')
    return root?.querySelector('img')?.naturalWidth > 0 && root.querySelector('video')?.videoWidth > 0
  })
  assert.equal(await strip.getByTestId('composer-attachment').count(), files.length)
  for (const item of files) {
    await strip.getByRole('button', {name: 'Open ' + item.name, exact: true}).click()
    const dialog = page.getByRole('dialog')
    if (item === file) await dialog.getByText('INV-42', {exact: true}).waitFor()
    if (item.name === 'tone.wav') await page.waitForFunction(() => document.querySelector('dialog audio')?.duration > 0)
    if (item.name === 'report.pdf') await dialog.frameLocator('iframe').getByText('Searchable content 42').waitFor()
    const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', {name: 'Download original'}).click()])
    assert.equal(download.suggestedFilename(), item.name)
    assert.deepEqual(await readFile(await download.path()), item.buffer)
    await dialog.getByRole('button', {name: 'Close ' + item.name, exact: true}).click()
  }
  await send.click()
  assert.equal(await strip.count(), 0)
  assert.equal(await send.count(), 0)
  const log = page.getByRole('log')
  for (const item of files) await log.getByRole('button', {name: 'Open ' + item.name, exact: true}).waitFor()
  await log.getByRole('button', {name: 'Open original.unknown'}).click()
  const [original] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Download original'}).click()])
  assert.deepEqual(await readFile(await original.path()), binary.buffer)
  await page.getByRole('button', {name: 'Close original.unknown'}).click()

  await page.getByRole('link', {name: 'Library', exact: true}).click()
  await page.getByRole('link', {name: /Invoice approval/}).click()
  const approve = page.getByRole('button', {name: 'Approve invoice'})
  await approve.click()
  assert.equal(await approve.isDisabled(), true)
  await page.getByText('Approved', {exact: true}).waitFor()
  await page.getByRole('link', {name: 'Library', exact: true}).click()
  await page.getByRole('link', {name: /Work status/}).click()
  await page.getByRole('button', {name: 'Collect source documents'}).click()
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '33')
  const source = await page.getByRole('link', {name: 'View example source'}).getAttribute('href')
  const response = await page.request.get(new URL(source, page.url()).href)
  assert.equal(response.ok(), true)
  assert.match(await response.text(), /from '@berry\/ui'/)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  for (const [category, entries] of Object.entries(groups)) {
    await page.goto(new URL('#category/' + category, address).href)
    const links = page.locator('.item-list a')
    assert.deepEqual((await links.allTextContents()).sort(), Object.keys(entries).map(key => key + category).sort())
    for (const name of Object.keys(entries)) {
      await page.goto(new URL('#agent/' + name, address).href)
      const frame = page.frameLocator('iframe[title="' + name + ' preview"]')
      await frame.locator('#ui-root:not([inert]) > *').first().waitFor({state: 'attached'})
      await interact(name, frame, page)
    }
  }
  await page.goto(new URL('#category/React', address).href)
  const stories = await page.locator('.item-list a').evaluateAll(items => items.map(item => item.href))
  assert.ok(stories.length)
  for (const url of stories) {
    await page.goto(url)
    await page.getByRole('heading', {name: new URL(url).hash.split('/').at(-1), exact: true}).waitFor()
    await page.locator('.canvas > *').first().waitFor({state: 'attached'})
    if (url.endsWith('/Button')) {
      await page.getByRole('button', {name: 'Save changes'}).click()
      assert.ok(await page.getByRole('button', {name: 'Saved'}).isDisabled())
    }
    if (url.endsWith('/LinkDestinations')) {
      await page.getByRole('link', {name: 'component library', exact: true}).click()
      await page.getByRole('heading', {name: 'Component library', exact: true}).waitFor()
    }
  }
  await page.setViewportSize({width: 1440, height: 900})
  await page.goto(new URL('#agent/Carousel', address).href)
  await interact('Carousel', page.frameLocator('iframe[title="Carousel preview"]'), page)
  assert.deepEqual(errors, [])
  console.log('Catalog passed: agent control interactions, React previews, mobile navigation, themes, examples and original attachment bytes.')
} finally {await browser.close()}
