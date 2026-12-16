import type {RuntimeRef} from '../../host/ui/runtime-ref.ts'
import {textQuote, type Observation, type Provenance, type WebResource, type SpecificResource, type TextQuoteSelector} from '../../adapters/content/annotation.ts'
import {destinationURL} from '../../host/ui/destination.ts'
import type {Value} from '../../runtime/memory/value.ts'

// Where something a person marks, drags or captures in this client came from:
// the Web Annotation specific resources a part carries in its metadata
// (adapters/content/annotation.ts). Berry's own messages and workspace files are
// named by their Berry addresses on the runtime they belong to.

export type SelectionContext = Readonly<{provenance?: Provenance; view?: Value; observation?: Observation}>
// RFC 5147 fragments select lines of text; Media Fragments select a rectangle.
const lines = 'http://tools.ietf.org/rfc/rfc5147', mediaFragments = 'http://www.w3.org/TR/media-frags/'

const base = (address: string) => address.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').at(-1) || address
// Positions count Unicode code points, as the Web Annotation model requires;
// the offsets given are a JavaScript string's code units.
const points = (text: string) => Array.from(text).length
const webResource = (id: string, label: string, format?: string): WebResource => ({id, label, ...(format && {format})})

/** A file of a workspace, by its Berry address, as it is now. */
export const workspaceFile = ({runtimeId, generation}: RuntimeRef, resource: string, path: string, mimeType?: string, session?: string): SpecificResource =>
  ({type: 'SpecificResource', source: webResource(destinationURL({kind: 'file', resource, id: path, runtimeId, generation, ...session === undefined ? {} : {session}}), base(path), mimeType),
    state: {type: 'TimeState', sourceDate: new Date().toISOString()}})

/** Text of a workspace file, by its quote, its position and its lines. */
export function fileQuote(file: SpecificResource, text: string, start: number, end: number, firstLine = 1): SpecificResource {
  const line = (offset: number) => firstLine - 1 + text.slice(0, offset).split('\n').length - 1
  return {...file, selector: [textQuote(text, start, end),
    // A section knows its absolute lines, but not how many characters precede it.
    ...firstLine === 1 ? [{type: 'TextPositionSelector' as const, start: points(text.slice(0, start)), end: points(text.slice(0, end))}] : [],
    {type: 'FragmentSelector', value: `line=${line(start)},${line(Math.max(start, end - 1)) + 1}`, conformsTo: lines}]}
}

/** A message of a thread, by its Berry address. */
export const message = (runtime: RuntimeRef, thread: string, id: string): SpecificResource =>
  ({type: 'SpecificResource', source: webResource(destinationURL({kind: 'message', thread, id, ...runtime}), 'message')})

export type Page = Readonly<{url: string; title?: string}>
// A served page may be one of the workspace's files: then what comes from the
// page comes from that file too. The host that knows the workspace names it.
export type Served = (url: string) => SpecificResource | undefined
// Render transports (srcdoc, blobs and data URLs) are not source identities.
// Their owner supplies the source independently of how its bytes are displayed.
export function sourceLink(url: string, name?: string, mimeType?: string): WebResource | undefined {
  try {
    const value = new URL(url)
    if (!['http:', 'https:', 'file:', 'berry:', 'sha256:'].includes(value.protocol) || value.username || value.password || url.length > 8192) return undefined
    return webResource(url, (name || base(url)).slice(0, 1024), mimeType)
  } catch {return undefined}
}
const page = (value: Page): WebResource | undefined => sourceLink(value.url, value.title)

/** Text of a page, by the element holding it and the quote within it, and by
 * the workspace file serving the page. */
export function pageText(value: Page, element: string, quote: TextQuoteSelector, served?: SpecificResource): Provenance {
  const source = page(value)
  return [...source ? [{type: 'SpecificResource' as const, source, selector: {type: 'CssSelector' as const, value: element, refinedBy: quote}}] : [],
    ...served ? [{...served, selector: quote}] : []]
}

// Text a page names: the element holding it, its own text and the text just
// before and after it there, as a page shown in a frame reports what is marked
// or dragged in it.
export type PageQuote = Readonly<{page: Page; element: string; quote: Readonly<{before: string; exact: string; after: string}>}>
/** Marked or dragged text of a page, by the quote the page reports. */
export const pageQuoted = ({page, element, quote}: PageQuote, served?: SpecificResource): Provenance =>
  pageText(page, element, textQuote(quote.before + quote.exact + quote.after, quote.before.length, quote.before.length + quote.exact.length), served)

/** A picture by its address, and by the workspace file serving it. */
export function picture(url: string, name?: string, mimeType?: string, served?: SpecificResource): Provenance {
  const source = sourceLink(url, name, mimeType)
  return [...source ? [{type: 'SpecificResource' as const, source}] : [], ...served ? [served] : []]
}

// An element a page shows wholly inside an area, by its selector, with its own text.
export type ShownElement = Readonly<{element: string; text?: string}>
/** An area of a page, in its CSS pixels, the element shown at its centre, the
 * elements wholly inside it, each with the text it holds, and the workspace
 * file serving the page. The elements are what an agent acts on or reads. */
export function pageArea(value: Page, area: Readonly<{x: number; y: number; width: number; height: number}>, element?: string, served?: SpecificResource,
  shown: readonly ShownElement[] = []): Provenance {
  const source = page(value)
  if (!source) return served ? [served] : []
  const css = ({element, text}: ShownElement): SpecificResource => ({type: 'SpecificResource', source,
    selector: {type: 'CssSelector', value: element, ...text ? {refinedBy: {type: 'TextQuoteSelector', exact: text, prefix: '', suffix: ''}} : {}}})
  return [{type: 'SpecificResource', source, selector: {type: 'FragmentSelector',
    value: `xywh=${Math.round(area.x)},${Math.round(area.y)},${Math.round(area.width)},${Math.round(area.height)}`, conformsTo: mediaFragments}},
  ...element ? [css({element})] : [], ...shown.filter(item => item.element !== element).slice(0, 12).map(css), ...served ? [served] : []]
}
