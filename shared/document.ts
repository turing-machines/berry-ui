import {scriptValue} from './html.ts'
import type {DocumentFile} from './platform/media-contracts.ts'
import {documentDescriptionLimits, readDocumentArea, readDocumentSelection, type DocumentArea, type DocumentSelection} from './document-description.ts'
import {capture, type Value} from '../../runtime/memory/value.ts'
import {isObject} from '../../utils/object.ts'

// A view checkpoint survives new bytes of the same source. It is neither file
// content nor an editor buffer. Each decoder gets one generation: a retired
// frame cannot overwrite its successor's reading position, even after close.
export class DocumentViewState {
  #value: Value = null
  #generation = 0
  open() {
    const generation = ++this.#generation
    return {value: this.#value, remember: (value: unknown) => {
      if (generation !== this.#generation) return
      if (!isObject(value)) throw new Error('Invalid document view state')
      this.#value = capture(value, 16384)
    }, close: () => {if (generation === this.#generation) this.#generation++}}
  }
}

export type DocumentScript = Readonly<{url: string} | {code: string}>
type DocumentCommand = Readonly<{status: 'bytes'; id: number; bytes?: Uint8Array<ArrayBuffer>; error?: string}>
  | Readonly<{status: 'describe'; id: number; area: DocumentArea}>

// One view owns its file reads, observations and lifetime. Both directions use
// its existing transport; a retired view cannot answer for its replacement.
export class DocumentView {
  readonly #file: DocumentFile | undefined
  readonly #send: (value: DocumentCommand) => void
  readonly #lifetime = new AbortController()
  readonly #reads = new Set<number>()
  readonly #descriptions = new Map<number, (value?: unknown, error?: unknown) => void>()
  #sequence = 0
  constructor(file: DocumentFile | undefined, send: (value: DocumentCommand) => void) {this.#file = file; this.#send = send}
  close(): void {
    this.#lifetime.abort()
    for (const finish of this.#descriptions.values()) finish(undefined, new Error('The selected document was closed'))
  }
  async describe(area: DocumentArea): Promise<DocumentSelection> {
    this.#lifetime.signal.throwIfAborted()
    area = readDocumentArea(area)
    if (this.#reads.size + this.#descriptions.size >= documentDescriptionLimits.pending) throw new Error('Too many pending document requests')
    const id = ++this.#sequence
    return new Promise((resolve, reject) => {
      const finish = (value?: unknown, error?: unknown) => {
        clearTimeout(timer); this.#descriptions.delete(id)
        try {if (error) throw error; resolve(readDocumentSelection(value))} catch (error) {reject(error)}
      }
      const timer = setTimeout(() => finish(undefined, new Error('The document could not describe this selection. Try again once it is ready.')), documentDescriptionLimits.milliseconds)
      this.#descriptions.set(id, finish)
      try {this.#send({status: 'describe', id, area})} catch (error) {finish(undefined, error)}
    })
  }
  receive(value: Readonly<Record<string, unknown>>): boolean {
    if (value.status === 'error' && value.terminal === true) this.close()
    if (value.status === 'description') {
      if (Number.isSafeInteger(value.id)) this.#descriptions.get(Number(value.id))?.(value.selection, value.error)
      return true
    }
    if (value.status !== 'read') return false
    const {id, offset, length} = value
    if (this.#lifetime.signal.aborted || !Number.isSafeInteger(id) || Number(id) < 1) return true
    if (!this.#file || !Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || Number(offset) < 0 || Number(length) < 1
      || Number(length) > 1048576 || Number(offset) + Number(length) > this.#file.size || this.#reads.has(Number(id))
      || this.#reads.size + this.#descriptions.size >= documentDescriptionLimits.pending) {
      this.#send({status: 'bytes', id: Number(id), error: 'Invalid document range or too many pending reads'}); return true
    }
    this.#reads.add(Number(id))
    const signal = AbortSignal.any([this.#lifetime.signal, AbortSignal.timeout(30000)])
    void this.#file.read(Number(offset), Number(length), signal).then(bytes => {
      signal.throwIfAborted()
      if (bytes.length !== length) throw new Error('The document range ended before its declared length')
      this.#send({status: 'bytes', id: Number(id), bytes})
    }).catch(error => {if (!this.#lifetime.signal.aborted) this.#send({status: 'bytes', id: Number(id), error: error instanceof Error ? error.message : String(error)})})
      .finally(() => this.#reads.delete(Number(id)))
    return true
  }
}

export type DocumentTransport = Readonly<{
  send(value: Record<string, unknown>): void
  listen(receive: (value: Record<string, unknown>) => void): () => void
}>

export function documentFrameTransport(element: HTMLIFrameElement, origin = '*'): DocumentTransport {
  return {send: value => element.contentWindow?.postMessage(value, origin, value.bytes instanceof ArrayBuffer ? [value.bytes] : []),
    listen: receive => {
      const listener = (event: MessageEvent) => {
        if (event.source === element.contentWindow && (origin === '*' || event.origin === origin) && event.data && typeof event.data === 'object') receive(event.data)
      }
      window.addEventListener('message', listener)
      return () => window.removeEventListener('message', listener)
    }}
}

// The mounted representation owns descriptions and selection, independently of
// the native or DOM transport. A live service gains no passive file authority.
export function bindDocument(element: HTMLElement, channel: string, file: DocumentFile | undefined,
  receive: (value: Record<string, unknown>) => void, transport: DocumentTransport): () => void {
  const view = new DocumentView(file, value => {
    const bytes = value.status === 'bytes' ? value.bytes?.buffer : undefined
    transport.send({channel, ...value, ...bytes ? {bytes} : {}})
  })
  const describe = (event: Event) => {
    const {area, accept} = (event as CustomEvent<{area: DocumentArea; accept(value: Promise<DocumentSelection>): void}>).detail
    accept(view.describe(area))
  }
  const clear = () => transport.send({channel, status: 'clear-selection'})
  const stop = transport.listen(value => {
    if (value.channel !== channel || view.receive(value)) return
    if (value.status === 'selected') {
      element.dispatchEvent(new CustomEvent('berry:selected', {bubbles: true, detail: value})); return
    }
    if (value.status === 'reading') element.dispatchEvent(new CustomEvent('berry:reading', {bubbles: true,
      detail: typeof value.scrollY === 'number' && Number.isFinite(value.scrollY) ? value.scrollY : 0}))
    receive(value)
  })
  element.addEventListener('berry:describe', describe)
  element.addEventListener('berry:clear-selection', clear)
  return () => {view.close(); stop(); element.removeEventListener('berry:describe', describe); element.removeEventListener('berry:clear-selection', clear)}
}

// Only our bundled renderer is executable. File descriptors have no
// origin/storage authority, and cannot request network or local dependencies.
export function documentHTML(input: unknown, script: DocumentScript, style: string, body: string, workers = false): string {
  const runtime = 'url' in script
    ? '<script nonce="berry-preview" src="' + script.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"></script>'
    : '<script nonce="berry-preview">' + script.code.replace(/<\/script/gi, '<\\/script') + '</script>'
  const policy = "default-src 'none'; script-src 'nonce-berry-preview'" + (workers ? " blob: 'wasm-unsafe-eval'" : '')
    // Offline vendor WASM loaders fetch bundled data URLs as well as blobs.
    // Neither scheme grants a network origin or a host filesystem path.
    + "; worker-src " + (workers ? 'blob:' : "'none'") + (workers ? '; connect-src blob: data:' : '')
    + "; style-src 'unsafe-inline' blob:; img-src data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'"
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><style>' + style + '</style>' + body
    + '<script id="input" type="application/json">' + scriptValue(input) + '</script>' + runtime + '</html>'
}
