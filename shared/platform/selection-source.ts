import type {RuntimeRef} from '../../../host/ui/runtime-ref.ts'
import {readProvenance, textQuote, type Provenance} from '../../../adapters/content/annotation.ts'
import {fileQuote, workspaceFile, type SelectionContext} from '../annotation.ts'
import type {DocumentArea, DocumentSelection} from '../document-description.ts'
import {isObject} from '../../../utils/object.ts'

// Where something marked, copied or dragged in this window came from. A
// workspace view names its resource in data-workspace and each file it shows by
// its path in data-source; conversation rows bind their original History source
// in data-provenance, independently of the row's rendering identity.

// Fields hold their own text: marking or moving text in one is the field's own.
export const fields = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

// The length of text within root before a point of it.
function offset(root: Node, container: Node, at: number): number {
  const before = document.createRange()
  before.setStart(root, 0); before.setEnd(container, at)
  return before.toString().length
}

/** Marked text: a passage of the workspace file a code view shows, by its
 * position in the file, or of a message of a thread. */
export function selectionProvenance(range: Range, runtime: RuntimeRef | undefined): Provenance | undefined {
  const node = range.commonAncestorContainer, owner = node instanceof Element ? node : node.parentElement
  if (!runtime || !owner) return undefined
  const code = owner.closest('[data-code-block][data-source]'), text = code?.querySelector('pre')
  const workspace = code?.closest('[data-workspace]')?.getAttribute('data-workspace')
  if (code && text && workspace && text.contains(range.startContainer) && text.contains(range.endContainer)) {
    // The file's text is the code itself, without the line numbers beside it.
    return [fileQuote(workspaceFile(runtime, workspace, code.getAttribute('data-source')!, undefined, code.closest('[data-workspace]')?.getAttribute('data-workspace-session') ?? undefined), text.textContent ?? '',
      offset(text, range.startContainer, range.startOffset), offset(text, range.endContainer, range.endOffset), Number(code.getAttribute('data-first-line') ?? 1))]
  }
  const source = shownSource(owner, runtime), surface = owner.closest('[data-provenance], [data-source]')
  if (source && surface && surface.contains(range.startContainer) && surface.contains(range.endContainer)) {
    const quote = textQuote(surface.textContent ?? '', offset(surface, range.startContainer, range.startOffset), offset(surface, range.endContainer, range.endOffset))
    // Rendered prose has quotes, not the original file's character/line offsets.
    return source.map(item => ({...item, selector: quote}))
  }
  return undefined
}

/** The nearest content owner, independently of its rendering transport. */
export function shownSource(element: Element | undefined, runtime: RuntimeRef | undefined, mimeType?: string): Provenance | undefined {
  const shown = element?.closest('[data-provenance], [data-source]'), bound = shown?.getAttribute('data-provenance')
  if (bound) return readProvenance(JSON.parse(bound))
  const workspace = shown?.closest('[data-workspace]')?.getAttribute('data-workspace')
  if (runtime && shown && workspace) return [workspaceFile(runtime, workspace, shown.getAttribute('data-source')!, mimeType, shown.closest('[data-workspace]')?.getAttribute('data-workspace-session') ?? undefined)]
  return undefined
}

export function shownArea(element: Element | undefined, area: Readonly<{x: number; y: number; width: number; height: number}>, runtime: RuntimeRef | undefined): SelectionContext {
  const provenance = shownSource(element, runtime) ?? shownWithin(area, runtime)
  const media = element?.closest('img, video, audio') as HTMLImageElement | HTMLVideoElement | HTMLAudioElement | null
  if (!media) return provenance ? {provenance} : {}
  const box = media.getBoundingClientRect(), player = 'currentTime' in media ? media : undefined
  const time = player && Number.isFinite(player.currentTime) ? player.currentTime : undefined
  return {...provenance ? {provenance} : {}, view: {kind: media.tagName.toLowerCase(),
    ...time === undefined ? {} : {time},
    viewport: {width: box.width, height: box.height, units: 'CSS pixels', objectFit: getComputedStyle(media).objectFit},
    area: {x: area.x - box.left, y: area.y - box.top, width: area.width, height: area.height},
    ...'naturalWidth' in media ? {width: media.naturalWidth, height: media.naturalHeight}
      : 'videoWidth' in media ? {width: media.videoWidth, height: media.videoHeight} : {}}}
}

/** One source owner for text, regions and decoded representations. */
export function documentContext(frame: HTMLElement, runtime: RuntimeRef | undefined, selected?: DocumentSelection): SelectionContext {
  const source = shownSource(frame, runtime, frame.closest('[data-media-type]')?.getAttribute('data-media-type') ?? undefined)
  // A decoded representation can differ from its source media type. Its
  // selectors then belong to that representation, not to the source bytes.
  const view = selected?.view
  const derived = isObject(view) && typeof view.mediaType === 'string' && source?.some(item => item.source.format !== view.mediaType)
  return {...source ? {provenance: source.map(item => ({...item,
    ...selected?.selectors.length && !derived ? {selector: selected.selectors} : {}}))} : {},
    ...selected ? {view: derived ? {representation: selected.view, selectors: selected.selectors} : selected.view,
      observation: {context: selected.observed}} : {}}
}

/** The mounted document owns the request and cancels it when it closes. */
export function describeDocument(frame: HTMLElement, area: DocumentArea): Promise<DocumentSelection> {
  let description: Promise<DocumentSelection> | undefined
  frame.dispatchEvent(new CustomEvent('berry:describe', {detail: {area, accept: (value: Promise<DocumentSelection>) => {description = value}}}))
  if (!description) throw new Error('The selected document is not ready')
  return description
}

/** What an area of this window shows of Berry's own: each message of a thread
 * and each workspace file a view shows that lies in it, in the order shown. */
export function shownWithin(area: Readonly<{x: number; y: number; width: number; height: number}>, runtime: RuntimeRef | undefined): Provenance | undefined {
  if (!runtime) return undefined
  const meets = (element: Element) => {
    const box = element.getBoundingClientRect()
    return box.width > 0 && box.height > 0 && box.left < area.x + area.width && box.right > area.x && box.top < area.y + area.height && box.bottom > area.y
  }
  const found = [...document.querySelectorAll('[data-workspace] [data-source], [data-provenance]')]
    .filter(meets).flatMap(element => shownSource(element, runtime) ?? [])
  const unique = [...new Map(found.map(item => [item.source.id, item])).values()].slice(0, 16)
  return unique.length ? unique : undefined
}
