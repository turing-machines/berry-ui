// Browser images and decoded image documents share one viewport. Pixel scale,
// fit, anchoring and gestures belong here, independent of the file's decoder.
import {isObject} from '../../utils/object.ts'

export function imageView(root: HTMLElement, image: HTMLImageElement, controls: HTMLElement, initial?: unknown) {
  const document = root.ownerDocument, events = new AbortController()
  const options = {signal: events.signal}
  const viewport = document.createElement('div'), canvas = document.createElement('div')
  viewport.setAttribute('aria-label', 'Image preview')
  viewport.tabIndex = 0
  viewport.title = 'Drag the image to attach it. Middle-drag or scroll to pan. Pinch or Ctrl/Command + scroll to zoom. Double-click to zoom. 0 to fit, 1 for actual size.'
  Object.assign(root.style, {display: 'flex', flexDirection: 'column', minHeight: '0', minWidth: '0'})
  Object.assign(viewport.style, {position: 'relative', flex: '1', minHeight: '0', overflow: 'auto', overscrollBehavior: 'contain', touchAction: 'none'})
  Object.assign(canvas.style, {display: 'grid', placeItems: 'center', minWidth: '100%', minHeight: '100%'})
  Object.assign(image.style, {display: 'block', maxWidth: 'none', maxHeight: 'none', objectFit: 'contain', userSelect: 'none'})
  image.draggable = true
  canvas.append(image); viewport.append(canvas); root.append(viewport)
  const group = document.createElement('div')
  group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'Image zoom')
  Object.assign(group.style, {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', flexShrink: '0', padding: '6px', color: 'inherit',
    font: 'var(--berry-type-labelMedium-size)/var(--berry-type-labelMedium-line) var(--berry-font-sans)'})
  controls.append(group)
  const saved = isObject(initial) ? initial : undefined
  let scale = typeof saved?.scale === 'number' && Number.isFinite(saved.scale) && saved.scale > 0 && saved.scale <= 8 ? saved.scale : undefined
  let restore = true
  const fitted = () => Math.min(1, viewport.clientWidth / image.naturalWidth, viewport.clientHeight / image.naturalHeight) || 1
  const current = () => scale ?? fitted()
  const button = (label: string, text: string, action: () => void) => {
    const node = document.createElement('button')
    node.type = 'button'; node.title = label; node.setAttribute('aria-label', label); node.textContent = text
    Object.assign(node.style, {minWidth: 'var(--berry-control-comfortable)', minHeight: 'var(--berry-control-comfortable)', padding: '0 10px', border: '0', borderRadius: 'var(--berry-radius-sm)',
      background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', flexShrink: '0'})
    node.addEventListener('click', action, options); group.append(node)
    return node
  }
  const render = () => {
    if (!image.naturalWidth) return
    const value = current(), width = image.naturalWidth * value, height = image.naturalHeight * value
    Object.assign(image.style, {width: width + 'px', height: height + 'px'})
    Object.assign(canvas.style, {width: width + 'px', height: height + 'px'})
    viewport.style.cursor = width > viewport.clientWidth || height > viewport.clientHeight ? 'grab' : 'zoom-in'
    percentage.textContent = Math.round(value * 100) + '%'
    fit.setAttribute('aria-pressed', String(scale === undefined))
    actual.setAttribute('aria-pressed', String(scale === 1))
    fit.style.background = scale === undefined ? 'var(--berry-muted)' : 'transparent'
    actual.style.background = scale === 1 ? 'var(--berry-muted)' : 'transparent'
    smaller.disabled = value <= Math.min(0.01, fitted())
    larger.disabled = value >= 8
    for (const button of [smaller, larger]) button.style.opacity = button.disabled ? 'var(--berry-opacity-disabled)' : '1'
    if (restore) {
      restore = false
      if (typeof saved?.left === 'number' && Number.isFinite(saved.left)) viewport.scrollLeft = saved.left
      if (typeof saved?.top === 'number' && Number.isFinite(saved.top)) viewport.scrollTop = saved.top
    }
  }
  const zoom = (value: number | undefined, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) => {
    const before = current(), rect = image.getBoundingClientRect(), box = viewport.getBoundingClientRect()
    const imageX = (box.left + x - rect.left) / before, imageY = (box.top + y - rect.top) / before
    scale = value === undefined ? undefined : Math.min(8, Math.max(Math.min(0.01, fitted()), value))
    render()
    viewport.scrollLeft = imageX * current() - x
    viewport.scrollTop = imageY * current() - y
  }
  const smaller = button('Zoom out', '−', () => zoom(current() / 1.25))
  const percentage = document.createElement('output')
  percentage.setAttribute('aria-label', 'Image scale'); percentage.setAttribute('aria-live', 'polite')
  Object.assign(percentage.style, {minWidth: '48px', textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontSize: 'var(--berry-type-labelSmall-size)'})
  group.append(percentage)
  const larger = button('Zoom in', '+', () => zoom(current() * 1.25))
  const fit = button('Fit image', 'Fit', () => zoom(undefined)), actual = button('Actual size', '100%', () => zoom(1))
  viewport.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const rect = viewport.getBoundingClientRect(), delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1)
    zoom(current() * Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.01), event.clientX - rect.left, event.clientY - rect.top)
  }, {...options, passive: false})
  viewport.addEventListener('dblclick', event => {
    event.preventDefault()
    const rect = viewport.getBoundingClientRect()
    zoom(scale === undefined ? Math.max(1, fitted() * 2) : undefined, event.clientX - rect.left, event.clientY - rect.top)
  }, options)
  const key = (event: KeyboardEvent) => {
    if (event.altKey || (event.target instanceof HTMLElement && event.target.matches('input,textarea,select,[contenteditable=true]'))) return
    if (event.key === '+' || event.key === '=') zoom(current() * 1.25)
    else if (event.key === '-') zoom(current() / 1.25)
    else if (event.key === '0') zoom(undefined)
    else if (event.key === '1') zoom(1)
    else if (event.target === viewport && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      viewport.scrollBy({left: event.key === 'ArrowLeft' ? -80 : event.key === 'ArrowRight' ? 80 : 0,
        top: event.key === 'ArrowUp' ? -80 : event.key === 'ArrowDown' ? 80 : 0})
    } else return
    event.preventDefault(); event.stopPropagation()
  }
  root.addEventListener('keydown', key, options)
  if (!root.contains(controls)) controls.addEventListener('keydown', key, options)
  const pointers = new Map<number, {x: number; y: number}>()
  const gesture = () => {
    const points = [...pointers.values()], a = points[0]!, b = points[1] ?? a
    return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y)}
  }
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.button !== 1) return
    // A primary mouse drag belongs to the shared file transfer mechanism.
    // Touch, the canvas background and the middle button pan this viewport.
    if (event.pointerType === 'mouse' && event.button === 0 && event.target === image) return
    if (event.button === 1) event.preventDefault()
    viewport.focus({preventScroll: true})
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
    viewport.setPointerCapture(event.pointerId)
  }, options)
  viewport.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return
    const before = gesture()
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
    const after = gesture(), rect = viewport.getBoundingClientRect()
    if (pointers.size > 1 && before.distance > 0) zoom(current() * after.distance / before.distance, before.x - rect.left, before.y - rect.top)
    viewport.scrollLeft -= after.x - before.x
    viewport.scrollTop -= after.y - before.y
  }, options)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    viewport.addEventListener(event, event => {pointers.delete(event.pointerId)}, options)
  image.addEventListener('load', render, options)
  const resize = new ResizeObserver(render)
  resize.observe(viewport)
  render()
  return {state: () => ({scale: scale ?? null, left: viewport.scrollLeft, top: viewport.scrollTop}),
    close: () => {events.abort(); resize.disconnect(); viewport.remove(); group.remove()}}
}
