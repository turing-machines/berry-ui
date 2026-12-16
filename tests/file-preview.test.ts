import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileFormat, mediaFormat} from '../../utils/file-format.ts'
import {readTextPreview, readDocumentBytes} from '../shared/media.ts'
import {DocumentView, DocumentViewState} from '../shared/document.ts'
import {DocumentDescription, readDocumentSelection} from '../shared/document-description.ts'
import {documentPreview} from '../shared/file-document.ts'

test('structured formats select complete native previews while authoritative MIME wins over filenames', () => {
  const families = [
    [['book.epub', 'book.fb2', 'book.mobi', 'book.azw', 'book.azw3'], 'book'],
    [['part.glb', 'part.gltf', 'part.obj', 'part.stl', 'part.ply', 'part.off', 'part.wrl', 'part.vrml'], 'model'],
  ] as const
  for (const [names, preview] of families) for (const name of names) {
    const format = fileFormat(name)!
    assert.equal(format.text, undefined, name + ' must bypass truncated text reads')
    assert.equal(documentPreview(format), preview, name)
    for (const mime of ['application/octet-stream', ...format.mediaTypes]) assert.equal(mediaFormat(mime, name), format, name + ': ' + mime)
    assert.equal(mediaFormat('application/pdf', name).kind, 'pdf', name)
    assert.equal(mediaFormat('text/plain', name).preview, undefined, name)
  }
  assert.equal(fileFormat('book.epub')!.kind, 'book')
  assert.equal(fileFormat('inventory.db')!.kind, 'database')
  assert.equal(documentPreview(fileFormat('inventory.db')!), undefined)
  assert.equal(mediaFormat('application/vnd.sqlite3'), fileFormat('inventory.db'))
  assert.equal(mediaFormat('application/json', 'analysis.ipynb'), fileFormat('analysis.ipynb'))
  for (const name of ['data.json', 'book.epub', 'inventory.db', 'part.gltf'])
    assert.equal(mediaFormat('application/json', name).preview, undefined)
  assert.equal(mediaFormat('application/vnd.ms-pki.stl', 'certificate.stl').preview, undefined)
})

test('reading positions belong to a view and survive bytes changing without accepting retired renderers', () => {
  const state = new DocumentViewState(), other = new DocumentViewState()
  const first = state.open(), independent = other.open()
  const position = {page: 2, viewport: {top: 140}}
  first.remember(position)
  position.viewport.top = 900
  independent.remember({page: 1})
  const next = state.open()
  assert.deepEqual(next.value, {page: 2, viewport: {top: 140}})
  assert.equal(Reflect.set(next.value as object, 'page', 9), false)
  first.remember({page: 99})
  first.close()
  next.remember({page: 3})
  next.close()
  next.remember({page: 100})
  assert.deepEqual(state.open().value, {page: 3})
  assert.deepEqual(other.open().value, {page: 1})
})

test('view checkpoints reject non-JSON or unbounded data without replacing an accepted position', () => {
  const state = new DocumentViewState(), view = state.open()
  view.remember({page: 2})
  for (const value of [null, [], {page: NaN}, {text: 'x'.repeat(16385)}, {date: new Date()}, {page: undefined}])
    assert.throws(() => view.remember(value))
  assert.deepEqual(state.open().value, {page: 2})
})

test('passive selection descriptions carry bounded representation data without choosing their source', () => {
  const selection = {selectors: [{type: 'FragmentSelector', value: 'page=2&viewrect=10,20,100,40', conformsTo: 'https://www.rfc-editor.org/rfc/rfc8118#section-3'}],
    view: {kind: 'pdf', pages: [{page: 2, text: 'Name'}]}, observed: {startedAt: '2026-11-04T10:00:00Z', completedAt: '2026-11-04T10:00:01Z'}}
  assert.deepEqual(readDocumentSelection(selection), selection)
  for (const invalid of [{...selection, source: 'file:///another.pdf'}, {...selection, selectors: [{type: 'CssSelector'}]},
    {...selection, selectors: Array(9).fill(selection.selectors[0])}, {...selection, view: {text: 'x'.repeat(16385)}}, {...selection, observed: {}}])
    assert.throws(() => readDocumentSelection(invalid), /Invalid (document selection|selection selectors|selected view|observation period)/)
})

test('passive documents can read only bounded ranges of their selected file and closing cancels pending reads', async () => {
  const replies: {id: number; bytes?: Uint8Array; error?: string}[] = [], active: AbortSignal[] = []
  const opened = Promise.withResolvers<void>()
  const reader = new DocumentView({size: 100, read: async (offset, length, signal) => {
    active.push(signal)
    if (offset === 20) {opened.resolve(); await new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), {once: true}))}
    return new Uint8Array(length).fill(offset)
  }}, value => replies.push(value))
  assert.equal(reader.receive({status: 'ready'}), false)
  reader.receive({status: 'read', id: 1, offset: 99, length: 2})
  assert.equal(active.length, 0)
  assert.match(replies[0]!.error!, /Invalid document range/)
  reader.receive({status: 'read', id: 2, offset: 20, length: 2})
  await opened.promise
  reader.close()
  assert.equal(active[0]!.aborted, true)
  await Promise.resolve(); await Promise.resolve()
  assert.equal(replies.length, 1, 'A retired frame receives no late data')
})

test('a document view retains observations after an entry failure and retires them on a terminal decoder failure', async () => {
  const sent: {status: string; id: number}[] = [], file = {size: 1, read: async () => new Uint8Array(1)}
  const view = new DocumentView(file, value => sent.push(value)), area = {x: 10, y: 20, width: 100, height: 40}
  const selected = {selectors: [], view: {kind: 'spreadsheet', sheet: 'Notes', cells: [{address: 'A1', value: 'Selected'}]},
    observed: {startedAt: '2026-11-04T10:00:00Z', completedAt: '2026-11-04T10:00:01Z'}}
  const first = view.describe(area)
  assert.equal(view.receive({status: 'error', terminal: false}), false)
  view.receive({status: 'description', id: sent[0]!.id, selection: selected})
  assert.deepEqual(await first, selected)
  const invalid = view.describe(area)
  view.receive({status: 'description', id: sent.at(-1)!.id, selection: {...selected, source: 'file:///other'}})
  await assert.rejects(invalid, /Invalid document selection/)
  const waiting = Array.from({length: 16}, () => view.describe(area))
  const closed = waiting.map(promise => assert.rejects(promise, /selected document was closed/))
  await assert.rejects(view.describe(area), /Too many pending document requests/)
  assert.equal(view.receive({status: 'error', terminal: true}), false)
  await Promise.all(closed)
  await assert.rejects(view.describe(area), /abort/i)
  assert.equal(view.receive({status: 'description', id: sent.at(-1)!.id, selection: selected}), true, 'A late response cannot revive the retired view')
})

test('live applications and passive files share selection descriptions without granting file reads', async () => {
  const area = {x: 10, y: 20, width: 100, height: 40}, reads: Record<string, unknown>[] = []
  const selected = {selectors: [], view: {kind: 'spreadsheet', cells: [{row: 1, column: 2, formula: '=SUM(A1:A5)'}]}}
  const renderer = new DocumentDescription(request => {assert.deepEqual(request, area); return selected}, value => host.receive(value))
  const host = new DocumentView(undefined, value => {if (!renderer.receive(value)) reads.push(value)})
  try {
    const before = Date.now()
    for (const result of [await host.describe(area), await renderer.describe(area)]) {
      const {observed, ...value} = result
      assert.deepEqual(value, selected, 'Direct selection and requested observations use the same decoder')
      assert.ok(Date.parse(observed.startedAt) >= before && Date.parse(observed.completedAt) <= Date.now(),
        'The renderer samples its context; the host does not invent an image capture time')
    }
    host.receive({status: 'read', id: 3, offset: 0, length: 1})
    assert.match(String(reads[0]?.error), /Invalid document range/)
    await assert.rejects(host.describe({...area, width: 0}), /Invalid document area/)
  } finally {host.close(); renderer.close()}
})

test('retiring a decoder cancels pending descriptions even when its vendor ignores cancellation', async () => {
  const entered = Promise.withResolvers<void>(), completion = Promise.withResolvers<never>(), sent: unknown[] = []
  const renderer = new DocumentDescription((_area, signal) => {
    assert.equal(signal.aborted, false); entered.resolve(); return completion.promise
  }, value => sent.push(value))
  const pending = renderer.describe({x: 0, y: 0, width: 10, height: 10})
  const rejected = assert.rejects(pending, /abort/i)
  await entered.promise
  renderer.close()
  await rejected
  completion.reject(new Error('Late vendor failure'))
  assert.deepEqual(sent, [])
  await assert.rejects(renderer.describe({x: 0, y: 0, width: 10, height: 10}), /abort/i)
})

test('document bytes are exact, bounded and release their resource stream on refusal', async () => {
  const bytes = Buffer.from([0, 255, 1, 128, 37]), signal = AbortSignal.timeout(1000)
  const part = {raw: bytes.toString('base64'), mediaType: 'application/pdf'}
  assert.deepEqual(Buffer.from(await readDocumentBytes(part, signal)), bytes)
  assert.deepEqual(Buffer.from(await readDocumentBytes((async function* () {yield bytes.subarray(0, 2); yield bytes.subarray(2)})(), signal)), bytes)
  let released = false
  const read = async () => new ReadableStream<Uint8Array>({
    start(controller) {controller.enqueue(bytes)},
    cancel() {released = true},
  })
  await assert.rejects(readDocumentBytes({url: 'fixture', mediaType: part.mediaType}, signal, read, 4), /preview limit/)
  assert.equal(released, true)
  await assert.rejects(readDocumentBytes(part, AbortSignal.abort(new Error('Closed'))), /Closed/)
})

test('inline and fetched text retain exact source and character encoding', async () => {
  const text = '﻿# Notes\r\n\r\nHello 🍓\r\n', raw = Buffer.from(text).toString('base64'), signal = AbortSignal.timeout(1000)
  const part = {raw, mediaType: 'text/markdown; charset=utf-8', filename: 'notes.md'}
  assert.deepEqual(await readTextPreview(part, signal), {text, truncated: false})
  const url = URL.createObjectURL(new Blob([Buffer.from(raw, 'base64')], {type: part.mediaType}))
  try {assert.deepEqual(await readTextPreview({url, mediaType: part.mediaType}, signal), {text, truncated: false})}
  finally {URL.revokeObjectURL(url)}
  assert.equal((await readTextPreview({mediaType: 'text/plain; charset=windows-1252', raw: '6Q=='}, signal)).text, 'é')
})

test('partial previews do not invent replacement characters or claim completeness', async () => {
  const signal = AbortSignal.timeout(1000), raw = Buffer.from('abc🍓tail').toString('base64')
  assert.deepEqual(await readTextPreview({mediaType: 'text/plain', raw}, signal, 5), {text: 'abc', truncated: true})
  await assert.rejects(readTextPreview({mediaType: 'text/plain', raw: Buffer.from([0xf0, 0x9f]).toString('base64')}, signal), /encoded data/)
  const controller = new AbortController()
  controller.abort(new Error('Preview closed'))
  await assert.rejects(readTextPreview({mediaType: 'text/plain', raw}, controller.signal), /Preview closed/)
})
