import {readUIContext, surfaceStyles} from '../shared/html.ts'
import {errorText} from '../../utils/error.ts'
import {DocumentDescription} from '../shared/document-description.ts'

// Passive file renderers share the same frame, theme and bounded worker
// lifetime. Adding a decoder must not create another window-message protocol.
export const input = JSON.parse(document.getElementById('input').textContent)
export const toolbar = document.getElementById('toolbar'), status = document.getElementById('status'), content = document.getElementById('content')
export const send = value => {
  const message = {channel: input.channel, ...value}
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message))
  else parent.postMessage(message, '*')
}
readUIContext(surfaceStyles)
const workers = [], urls = [], closing = []
export const onDispose = close => closing.push(close)
// The vendor owns the live viewport. The host keeps only this bounded restore
// checkpoint for the same source, outside the file's immutable bytes. Each
// renderer describes its own position; none gets a separate message channel.
export function viewState(capture) {
  let frame = 0
  const publish = () => {
    frame = 0
    if (closed) return
    const state = capture()
    if (state !== undefined) send({status: 'view-state', state})
  }
  const changed = () => {if (!closed && !frame) frame = requestAnimationFrame(publish)}
  const events = new AbortController()
  for (const event of ['scroll', 'input', 'change', 'click', 'pointermove', 'pointerup', 'touchmove', 'keyup', 'wheel'])
    window.addEventListener(event, changed, {capture: true, passive: true, signal: events.signal})
  onDispose(() => {events.abort(); cancelAnimationFrame(frame)})
  return changed
}
const reads = new Map()
let nextRead = 0, closed = false
export const intersection = (area, box) => {
  const x = Math.max(area.x, box.left), y = Math.max(area.y, box.top)
  const right = Math.min(area.x + area.width, box.right), bottom = Math.min(area.y + area.height, box.bottom)
  return right > x && bottom > y ? {x, y, width: right - x, height: bottom - y} : undefined
}
function rangeIntersects(area, range) {
  const boxes = range.getClientRects()
  for (let i = 0; i < boxes.length; i++) if (intersection(area, boxes[i])) return true
  return false
}
// Only text actually laid out in the selected viewport is observed. Toolbar,
// hidden pages and offscreen cells cannot masquerade as selected document text.
export function selectionText(area, root = content, limit = 4096) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange(), pieces = []
  let length = 0
  for (let node = walker.nextNode(); node && length < limit; node = walker.nextNode()) {
    range.selectNodeContents(node)
    if (!rangeIntersects(area, range)) continue
    let text = ''
    for (let at = 0; at < node.length && length + text.length < limit; at++) {
      range.setStart(node, at); range.setEnd(node, at + 1)
      if (rangeIntersects(area, range)) text += node.data[at]
    }
    if (text.trim()) {pieces.push(text.trim()); length += text.length}
  }
  return pieces.join('\n')
}
let describeArea = area => ({selectors: [], view: {kind: input.kind, text: selectionText(area)}})
export const describeSelection = describe => {describeArea = describe}
const descriptions = new DocumentDescription(async area => {
  const selection = await describeArea(area)
  return {...selection, view: {mediaType: input.mediaType, ...selection.view}}
}, send)
onDispose(() => descriptions.close())
const receive = async event => {
  if (event.source !== (window.ReactNativeWebView ? window : parent) || event.data?.channel !== input.channel || closed) return
  if (descriptions.receive(event.data)) return
  if (event.data.status === 'clear-selection') {getSelection()?.removeAllRanges(); return}
  if (event.data.status !== 'bytes') return
  const waiting = reads.get(event.data.id)
  if (!waiting) return
  reads.delete(event.data.id); clearTimeout(waiting.timer)
  if (typeof event.data.error === 'string') {waiting.reject(new Error(event.data.error)); return}
  try {
    const bytes = window.ReactNativeWebView ? Uint8Array.from(atob(event.data.raw), value => value.charCodeAt(0)) : new Uint8Array(event.data.bytes)
    if (bytes.length !== waiting.length) throw new Error('The document range ended before its declared length')
    waiting.resolve(bytes)
  } catch (error) {waiting.reject(error)}
}
window.addEventListener('message', receive)
const selected = async event => {
  if (event.type === 'keyup' && !event.shiftKey && event.key !== 'Shift') return
  const selection = getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return
  const range = selection.getRangeAt(0), node = range.commonAncestorContainer
  const owner = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement
  // A renderer may scope vendor document styles with Shadow DOM. DOM.contains
  // stops at that boundary; selection still belongs to the containing document,
  // through the same observation channel as an ordinary text layer.
  let boundary = owner
  while (boundary && !content.contains(boundary)) boundary = boundary.getRootNode().host
  if (!boundary || owner.closest('input, textarea, select, [contenteditable]')) return
  const text = range.toString()
  if (!text.trim() || text.length > 102400) return
  const marked = range.cloneRange(), box = range.getBoundingClientRect(), area = {x: box.x, y: box.y, width: box.width, height: box.height}
  try {
    const described = await descriptions.describe(area), current = getSelection()
    if (closed || !current?.rangeCount || marked.compareBoundaryPoints(Range.START_TO_START, current.getRangeAt(0))
      || marked.compareBoundaryPoints(Range.END_TO_END, current.getRangeAt(0))) return
    send({status: 'selected', text, area, selection: described})
  } catch (error) {if (!closed) failure(error, {terminal: false})}
}
window.addEventListener('pointerup', selected)
window.addEventListener('keyup', selected)
onDispose(() => {
  closed = true; window.removeEventListener('message', receive)
  window.removeEventListener('pointerup', selected); window.removeEventListener('keyup', selected)
  for (const waiting of reads.values()) {clearTimeout(waiting.timer); waiting.reject(new Error('The document was closed'))}
  reads.clear()
})
// Whole-file decoders declare their representation budget here. PDF requests
// only needed ranges and owns its page/worker budgets instead.
export async function readBytes(offset = 0, length = input.bytes) {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > input.bytes
    || length > 64 * 1024 * 1024) throw new Error('This document range exceeds the preview allowance')
  const result = new Uint8Array(length)
  for (let used = 0; used < length;) {
    if (closed) throw new Error('The document was closed')
    const size = Math.min(262144, length - used), id = ++nextRead
    const bytes = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {reads.delete(id); reject(new Error('The document read took too long'))}, 30000)
      reads.set(id, {resolve, reject, timer, length: size})
      send({status: 'read', id, offset: offset + used, length: size})
    })
    result.set(bytes, used); used += bytes.length
  }
  return result
}
export const worker = source => {
  const url = URL.createObjectURL(new Blob([source], {type: 'text/javascript'}))
  urls.push(url)
  const result = new Worker(url)
  workers.push(result)
  return result
}
export const dispose = () => {
  for (const close of closing.splice(0)) close()
  for (const item of workers.splice(0)) item.terminate()
  for (const url of urls.splice(0)) URL.revokeObjectURL(url)
}
window.addEventListener('pagehide', dispose, {once: true})
export const failure = (error, {terminal = true} = {}) => {
  if (closed) return
  if (terminal) dispose()
  status.hidden = false
  status.setAttribute('role', 'alert')
  status.replaceChildren()
  element('div', '', status).textContent = 'This file could not be previewed.'
  const details = element('details', '', status)
  element('summary', '', details).textContent = 'Technical details'
  element('pre', '', details).textContent = errorText(error)
  send({status: 'error', terminal})
}
export const element = (tag, label, parent = toolbar) => {
  const node = document.createElement(tag)
  if (label) node.setAttribute('aria-label', label)
  parent.append(node)
  return node
}
export const button = (label, action, {icon, parent = toolbar} = {}) => {
  const node = element('button', label, parent)
  node.type = 'button'; node.title = label; node.onclick = action
  if (icon) {
    node.className = 'icon-button'
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    for (const [name, value] of Object.entries({viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor',
      'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true})) svg.setAttribute(name, String(value))
    for (const [tag, attributes] of icon) {
      const shape = document.createElementNS(svg.namespaceURI, tag)
      for (const [name, value] of Object.entries(attributes)) if (name !== 'key') shape.setAttribute(name, String(value))
      svg.append(shape)
    }
    node.append(svg)
  } else node.textContent = label
  return node
}
export function workerRequests(source, label, {ready = false} = {}) {
  const parser = worker(source), pending = new Map()
  let sequence = 0, stopped = false, started = !ready
  const close = error => {
    stopped = true
    for (const waiting of pending.values()) {clearTimeout(waiting.timer); waiting.reject(error)}
    pending.clear()
  }
  onDispose(() => close(new Error('The file viewer was closed.')))
  parser.onmessage = ({data}) => {
    // A worker can receive messages before asynchronous vendor startup finishes.
    // Keep startup inside each request's existing deadline and pending record,
    // rather than adding a separate initialization queue or unbounded wait.
    if (data.ready === true && !started) {
      started = true
      for (const waiting of pending.values()) waiting.dispatch()
      return
    }
    const waiting = pending.get(data.id)
    if (!waiting) return
    pending.delete(data.id); clearTimeout(waiting.timer)
    if (data.error) waiting.reject(new Error(data.error)); else waiting.resolve(data.value)
  }
  parser.onerror = () => {const error = new Error(label + ' could not read this file.'); close(error); failure(error)}
  return (value, transfer = []) => new Promise((resolve, reject) => {
    if (stopped) {reject(new Error('The file viewer was closed.')); return}
    const id = ++sequence, timer = setTimeout(() => {
      const error = new Error(label + ' took too long to read this file.')
      close(error); failure(error)
    }, 30000)
    const dispatch = () => parser.postMessage({id, ...value}, transfer)
    pending.set(id, {resolve, reject, timer, dispatch})
    if (started) dispatch()
  })
}
window.addEventListener('touchstart', () => send({status: 'reading'}), {passive: true})
window.addEventListener('wheel', () => send({status: 'reading'}), {passive: true})
