import DOMPurify from 'dompurify'
import {EPUB} from 'foliate-js/epub.js'
import {makeFB2} from 'foliate-js/fb2.js'
import {MOBI, isMOBI} from 'foliate-js/mobi.js'
import {mediaFormat} from '../../utils/file-format.ts'
import {archiveLimits} from '../../adapters/archive/contract.ts'
import {input, status, content, send, failure, element, button, workerRequests, readBytes, onDispose, describeSelection, selectionText, viewState} from './document-view.mjs'

// Foliate owns book parsing and resource resolution. Archive owns ZIP decoding;
// this adapter supplies its bounded immutable members to the vendor loader.
async function epub(bytes) {
  const request = workerRequests(__ARCHIVE_WORKER__, 'The book archive reader')
  const {entries} = await request({operation: 'open', bytes: bytes.buffer, mediaType: 'application/zip'}, [bytes.buffer])
  const members = new Map(), loaded = new Map()
  let used = 0
  for (const entry of entries) if (entry.kind === 'file') {
    if (members.has(entry.name)) throw new Error('The book contains an ambiguous resource name.')
    members.set(entry.name, entry)
  }
  const read = name => {
    const entry = members.get(name)
    if (!entry) return null
    if (!loaded.has(name)) loaded.set(name, (async () => {
      const result = await request({operation: 'read', index: entry.index})
      if (result.password) throw new Error('Encrypted book resources cannot be displayed.')
      used += result.bytes.length
      if (used > archiveLimits.bytes) throw new Error('The decoded book exceeds the preview allowance.')
      return result.bytes
    })())
    return loaded.get(name)
  }
  const book = new EPUB({loadText: async name => {const bytes = await read(name); return bytes ? new TextDecoder().decode(bytes) : null},
    loadBlob: async name => {const bytes = await read(name); return bytes ? new Blob([bytes]) : null},
    getSize: name => members.get(name)?.bytes ?? 0,
    sha1: async bytes => new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))})
  try {await book.init()} catch (error) {book.destroy(); throw error}
  book.transformTarget.addEventListener('load', ({detail}) => {if (detail.isScript) detail.allow = false})
  return book
}

async function unzlib(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  const reader = stream.getReader(), chunks = []
  let size = 0
  try {
    for (;;) {
      const {value, done} = await reader.read()
      if (done) break
      size += value.length
      if (size > archiveLimits.memberBytes) throw new Error('The book font exceeds the preview allowance.')
      chunks.push(value)
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer())
  } finally {await reader.cancel(); reader.releaseLock()}
}

class BookDocument {
  #book
  #index = -1
  #busy = false
  #closed = false
  #lifetime = new AbortController()
  #shadow
  #viewport
  #previous
  #next
  #chapters
  #position
  #remember
  #restored = false
  constructor(book) {
    this.#book = book
    onDispose(() => {this.#closed = true; this.#lifetime.abort(); book.destroy?.()})
    // Book CSS remains inside a shadow tree. Its containing viewport clips
    // positioned descendants, including :host rules, away from our controls.
    this.#viewport = element('div', 'Book content', content)
    Object.assign(this.#viewport.style, {position: 'absolute', inset: '0', overflow: 'auto', contain: 'paint', background: 'white', color: 'black'})
    const host = element('div', '', this.#viewport)
    this.#shadow = host.attachShadow({mode: 'open'})
    this.#remember = viewState(() => this.#index < 0 ? undefined : {section: book.sections[this.#index].id,
      top: this.#viewport.scrollTop, left: this.#viewport.scrollLeft})
    this.#shadow.addEventListener('click', event => {
      const link = event.target.closest?.('a[href]')
      if (!link) return
      event.preventDefault()
      const href = link.getAttribute('href')
      if (!book.isExternal?.(href)) void this.navigate(book.sections[this.#index].resolveHref?.(href) ?? href).catch(failure)
    })
    this.#previous = button('Previous section', () => void this.show(this.#index - 1).catch(failure))
    this.#chapters = element('select', 'Table of contents')
    const prompt = element('option', '', this.#chapters)
    prompt.textContent = 'Table of contents'; prompt.value = ''
    const append = (items, depth = 0) => {for (const item of items ?? []) {
      if (item.href) {
        const option = element('option', '', this.#chapters)
        option.textContent = '  '.repeat(depth) + (item.label || 'Untitled chapter'); option.value = item.href
      }
      append(item.subitems, depth + 1)
    }}
    append(book.toc)
    this.#chapters.onchange = () => {if (this.#chapters.value) void this.navigate(this.#chapters.value).catch(failure)}
    this.#next = button('Next section', () => void this.show(this.#index + 1).catch(failure))
    this.#position = element('span', 'Book position')
    this.#update()
    describeSelection(area => ({selectors: [],
      view: {kind: 'book', section: this.#index + 1, sections: book.sections.length, text: selectionText(area, this.#shadow)}}))
  }
  #update() {
    this.#previous.disabled = this.#busy || this.#index <= 0
    this.#next.disabled = this.#busy || this.#index >= this.#book.sections.length - 1
    this.#chapters.disabled = this.#busy
    this.#position.textContent = (this.#index + 1) + ' / ' + this.#book.sections.length
  }
  async navigate(href) {
    if (this.#busy || this.#closed) return
    const target = await this.#book.resolveHref(href)
    if (!target || !Number.isInteger(target.index)) throw new Error('The book link does not name a readable section.')
    await this.show(target.index, target.anchor)
  }
  async open() {
    // Foliate owns section identity for every supported book container. A
    // removed chapter cannot donate its scroll offset to a different chapter.
    const index = this.#book.sections.findIndex(section => section.id === input.viewState?.section)
    this.#restored = index < 0
    await this.show(Math.max(0, index))
  }
  async show(index, anchor) {
    if (this.#busy || this.#closed) return
    const section = this.#book.sections[index]
    if (!section) throw new Error('The book section is unavailable.')
    this.#busy = true; this.#update(); send({status: 'opening'})
    try {
      if (this.#index !== index) {
        const url = await section.load()
        if (!url || !url.startsWith('blob:')) throw new Error('The book section did not produce an in-memory document.')
        if (this.#closed) {this.#book.destroy?.(); return}
        const response = await fetch(url, {signal: AbortSignal.any([this.#lifetime.signal, AbortSignal.timeout(30000)])})
        const source = await response.text()
        if (this.#closed) return
        // Book bytes never acquire our script nonce, API, forms or navigation.
        // DOMPurify owns markup admission; CSP independently denies networking.
        const document = DOMPurify.sanitize(source, {WHOLE_DOCUMENT: true, RETURN_DOM: true,
          ADD_TAGS: ['link'], FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'meta', 'base'],
          FORBID_ATTR: ['nonce', 'is', 'srcdoc', 'contenteditable', 'autofocus'],
          ALLOWED_URI_REGEXP: /^(?:(?:blob|data|filepos|kindle):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i})
        this.#shadow.replaceChildren(document)
        if (this.#index >= 0) this.#book.sections[this.#index].unload?.()
        this.#index = index
        this.#viewport.scrollTop = 0
      }
      const target = anchor?.(this.#shadow)
      target?.scrollIntoView?.({block: 'start'})
      if (!this.#restored) {
        this.#restored = true
        if (Number.isFinite(input.viewState?.top)) this.#viewport.scrollTop = input.viewState.top
        if (Number.isFinite(input.viewState?.left)) this.#viewport.scrollLeft = input.viewState.left
      }
      this.#remember()
      status.hidden = true; send({status: 'ready'})
    } finally {this.#busy = false; this.#update()}
  }
}

async function open() {
  const bytes = await readBytes(), file = new Blob([bytes])
  const format = mediaFormat(input.mediaType, input.filename)
  const book = format.mediaTypes[0] === 'application/epub+zip' ? await epub(bytes)
    : format.mediaTypes[0] === 'application/x-fictionbook+xml' ? await makeFB2(file)
    : await isMOBI(file) ? await new MOBI({unzlib}).open(file) : null
  if (!book?.sections?.length) {book?.destroy?.(); throw new Error('This file contains no readable book sections.')}
  await new BookDocument(book).open()
}
void open().catch(failure)
