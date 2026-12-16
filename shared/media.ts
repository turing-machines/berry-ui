import {MediaType} from '../../utils/media-type.ts'
import type {MediaSource, FileMedia, DocumentFile} from './platform/media-contracts.ts'
import type {Berry, ContentQuery} from '../../sdk/node/index.ts'
import type {FilePart} from '../../runtime/memory/file.ts'

export type TextPreview = Readonly<{text: string; truncated: boolean}>
type ReadBytes = (url: string, signal: AbortSignal) => Promise<ReadableStream<Uint8Array>>
export type FileOrigin = Pick<ContentQuery, 'sessionId' | 'position'>
export const retainedMedia = (api: {history: Pick<Berry['history'], 'readFile'>}, part: FilePart, origin: FileOrigin): FileMedia =>
  ({api, source: {...origin, ref: part.file.$ref}, bytes: part.bytes, mediaType: part.mediaType, filename: part.filename})

// The same accepted position supplies complete playback and seekable document
// ranges. Only the authenticated SDK selects the transport credentials.
async function fileStream(part: FileMedia, offset: number, length: number, signal: AbortSignal) {
  const range = offset || length < part.bytes ? 'bytes=' + offset + '-' + (offset + length - 1) : undefined
  const response = await part.api.history.readFile({...part.source, ...(range && {range})}, signal)
  if (!response.body || response.status !== (range ? 206 : 200) || Number(response.headers.get('content-length')) !== length
    || range && response.headers.get('content-range') !== 'bytes ' + offset + '-' + (offset + length - 1) + '/' + part.bytes) {
    await response.body?.cancel()
    throw new Error('Original file range differs from the selection')
  }
  return response.body
}

export async function fetchMedia(url: string, signal: AbortSignal, request: typeof fetch = fetch): Promise<ReadableStream<Uint8Array>> {
  const response = await request(url, {signal, credentials: 'omit'})
  if (!response.ok || !response.body) throw new Error(`File bytes could not be loaded (HTTP ${response.status})`)
  return response.body
}

// Every decoder consumes this byte reader. Representation budgets belong to
// the decoder; closing a preview cancels the stream, never its retained file.
export async function* previewBytes(part: MediaSource['part'], signal: AbortSignal, read: ReadBytes = fetchMedia): AsyncGenerator<Uint8Array> {
  signal.throwIfAborted()
  if ('raw' in part) {
    for (let offset = 0; offset < part.raw.length; offset += 65536) {
      signal.throwIfAborted()
      yield Uint8Array.from(atob(part.raw.slice(offset, offset + 65536)), character => character.charCodeAt(0))
    }
    return
  }
  const reader = ('source' in part ? await fileStream(part, 0, part.bytes, signal) : await read(part.url, signal)).getReader()
  try {
    for (;;) {
      signal.throwIfAborted()
      const chunk = await reader.read()
      if (chunk.done) return
      yield chunk.value
    }
  } finally {await reader.cancel()}
}

export async function readTextPreview(part: MediaSource['part'], signal: AbortSignal, limit = 1_048_576,
  read: ReadBytes = fetchMedia): Promise<TextPreview> {
  const decoder = new TextDecoder(new MediaType(part.mediaType).parameters.charset ?? 'utf-8', {fatal: true, ignoreBOM: true})
  let text = '', bytes = 0
  for await (const chunk of previewBytes(part, signal, read)) {
    text += decoder.decode(chunk.subarray(0, Math.max(0, limit - bytes)), {stream: true})
    bytes += chunk.byteLength
    if (bytes > limit) return {text, truncated: true}
  }
  return {text: text + decoder.decode(), truncated: false}
}

export async function readDocumentBytes(part: MediaSource['part'] | AsyncIterable<Uint8Array>, signal: AbortSignal, read: ReadBytes = fetchMedia,
  limit = 64 * 1024 * 1024): Promise<Uint8Array<ArrayBuffer>> {
  signal.throwIfAborted()
  const chunks: Uint8Array[] = []
  let length = 0
  for await (const chunk of Symbol.asyncIterator in part ? part : previewBytes(part, signal, read)) {
    signal.throwIfAborted()
    length += chunk.byteLength
    if (length > limit) throw new Error(`This document exceeds the ${Math.floor(limit / 1048576)} MiB preview limit. Download the original to open it.`)
    chunks.push(chunk)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.byteLength}
  return bytes
}

export async function documentFile(part: MediaSource['part'], signal: AbortSignal, read: ReadBytes = fetchMedia): Promise<DocumentFile> {
  if ('source' in part) return {size: part.bytes, read: async (offset, length, signal) => {
    signal.throwIfAborted()
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > part.bytes)
      throw new Error('Range is outside the original file')
    return length ? readDocumentBytes(await fileStream(part, offset, length, signal), signal, read, length) : new Uint8Array(0)
  }}
  const bytes = await readDocumentBytes(part, signal, read)
  return {size: bytes.length, read: async (offset, length, signal) => {signal.throwIfAborted(); return bytes.slice(offset, offset + length)}}
}
