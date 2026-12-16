import {input, toolbar, status, content, send, failure, element, button, workerRequests, onDispose, readBytes, describeSelection, intersection, viewState} from './document-view.mjs'
import {imageView} from '../shared/image-view.ts'
import {mediaFormat} from '../../utils/file-format.ts'

async function imageDocument() {
  const specialized = mediaFormat(input.mediaType, input.filename).preview === 'image'
  const request = specialized ? workerRequests(__IMAGE_WORKER__, 'The image decoder') : undefined
  const bytes = await readBytes()
  const {frames} = request ? await request({operation: 'open', bytes: bytes.buffer, mediaType: input.mediaType, filename: input.filename}, [bytes.buffer]) : {frames: [null]}
  const image = element('img', '', content)
  image.alt = input.filename ?? 'Image'
  // One view owns zoom for ordinary images and decoded pages, including native
  // WebViews. The decoder only supplies pixels; changing a page retains zoom.
  const zoomControls = element('div', '', document.body)
  const viewport = input.thumbnail ? undefined : imageView(content, image, zoomControls, input.viewState?.viewport)
  if (viewport) onDispose(viewport.close)
  else Object.assign(image.style, {width: '100%', height: '100%', objectFit: 'contain'})
  let selected = Number.isSafeInteger(input.viewState?.frame) ? Math.max(0, Math.min(frames.length - 1, input.viewState.frame)) : 0, revision = 0, url
  const remember = viewState(() => ({frame: selected, ...viewport ? {viewport: viewport.state()} : {}}))
  describeSelection(area => {
    const box = image.getBoundingClientRect(), within = intersection(area, box)
    const rect = within && [within.x - box.left, within.y - box.top, within.width, within.height]
      .map((value, index) => Math.round(value * (index % 2 ? image.naturalHeight / box.height : image.naturalWidth / box.width)))
    return {selectors: rect && frames.length === 1 ? [{type: 'FragmentSelector', value: 'xywh=' + rect.join(','), conformsTo: 'http://www.w3.org/TR/media-frags/'}] : [],
      view: {kind: input.kind, frame: selected + 1, frames: frames.length, ...rect ? {rect, units: 'pixels'} : {}}}
  })
  const draw = async () => {
    const current = ++revision
    previous.disabled = true; next.disabled = true; number.disabled = true
    const value = request ? await request({operation: 'frame', index: selected})
      : {bytes}
    if (current !== revision) return
    if (url) URL.revokeObjectURL(url)
    url = URL.createObjectURL(new Blob([value.bytes], {type: request ? 'image/png' : input.mediaType}))
    image.src = url
    await image.decode()
    if (current !== revision) return
    status.hidden = true
    previous.disabled = selected === 0; next.disabled = selected === frames.length - 1
    number.disabled = false; number.value = String(selected + 1)
    remember()
    send({status: 'ready', width: image.naturalWidth, height: image.naturalHeight})
  }
  const change = action => () => {action(); void draw().catch(failure)}
  const previous = button('Previous image', change(() => {selected = Math.max(0, selected - 1)}))
  const number = element('input', 'Image')
  number.type = 'number'; number.min = '1'; number.max = String(frames.length); number.value = '1'
  number.onchange = change(() => {const value = Number(number.value); if (Number.isInteger(value) && value >= 1 && value <= frames.length) selected = value - 1})
  element('span', 'Image count').textContent = ' / ' + frames.length
  const next = button('Next image', change(() => {selected = Math.min(frames.length - 1, selected + 1)}))
  toolbar.hidden = input.thumbnail || frames.length < 2
  onDispose(() => {if (url) URL.revokeObjectURL(url)})
  await draw()
}
void imageDocument().catch(failure)
