import {getDocument, PDFWorker, PDFDataRangeTransport, AnnotationMode, PasswordResponses} from 'pdfjs-dist/build/pdf.mjs'
import {TableView} from './table-view.mjs'
import {EventBus, PDFViewer, PDFLinkService, PDFFindController, FindState} from 'pdfjs-dist/web/pdf_viewer.mjs'
import {__iconNode as chevronLeft} from 'lucide-react/dist/esm/icons/chevron-left.js'
import {__iconNode as chevronRight} from 'lucide-react/dist/esm/icons/chevron-right.js'
import {__iconNode as zoomOut} from 'lucide-react/dist/esm/icons/zoom-out.js'
import {__iconNode as zoomIn} from 'lucide-react/dist/esm/icons/zoom-in.js'
import {__iconNode as searchIcon} from 'lucide-react/dist/esm/icons/search.js'
import {__iconNode as closeIcon} from 'lucide-react/dist/esm/icons/x.js'
import {input, toolbar, status, content, send, worker, failure, element, button, workerRequests, onDispose, readBytes,
  describeSelection, selectionText, intersection, viewState} from './document-view.mjs'
const pdfAssets = __PDF_ASSETS__

async function pdf() {
  const style = document.createElement('style')
  style.textContent = __PDF_STYLE__
  document.head.prepend(style)
  // All font/CMap/WASM inputs ship with this exact PDF.js version. No URL in
  // an untrusted PDF can become a network or local filesystem dependency.
  class BinaryDataFactory {
    async fetch({kind, filename}) {
      const raw = pdfAssets[kind]?.[filename]
      if (!raw) throw new Error('Bundled PDF resource is unavailable: ' + filename)
      return Uint8Array.from(atob(raw), character => character.charCodeAt(0))
    }
  }
  const native = worker(__PDF_WORKER__), engine = new PDFWorker({port: native})
  const container = element('div', 'PDF pages', content)
  container.id = 'pdf'; container.tabIndex = 0
  const pages = element('div', '', container)
  pages.className = 'pdfViewer'
  const bus = new EventBus(), links = new PDFLinkService({eventBus: bus})
  links.externalLinkEnabled = false
  const find = new PDFFindController({linkService: links, eventBus: bus})
  const lifetime = new AbortController()
  const viewer = new PDFViewer({container, viewer: pages, eventBus: bus, linkService: links, findController: find,
    annotationMode: AnnotationMode.ENABLE, enableAutoLinking: false, maxCanvasPixels: 16 * 1024 * 1024, abortSignal: lifetime.signal})
  links.setViewer(viewer)
  describeSelection(async area => {
    const selected = []
    let remainingFields = 8
    for (let index = 0; index < viewer.pagesCount; index++) {
      const page = viewer.getPageView(index), box = page.canvas?.getBoundingClientRect()
      if (!box?.width || !box.height || !page.pdfPage) continue
      const within = intersection(area, box)
      if (!within) continue
      const viewport = page.viewport
      const point = (x, y) => viewport.convertToPdfPoint((x - box.left) * viewport.width / box.width, (y - box.top) * viewport.height / box.height)
      const corners = [point(within.x, within.y), point(within.x + within.width, within.y),
        point(within.x, within.y + within.height), point(within.x + within.width, within.y + within.height)]
      const xs = corners.map(value => value[0]), ys = corners.map(value => value[1]), unit = page.pdfPage.userUnit
      // RFC 8118 section 3: default user-space units, down and right from
      // the page's upper-left corner, independent of zoom/scroll/rotation.
      const rect = [Math.min(...xs) - viewport.viewBox[0], viewport.viewBox[3] - Math.max(...ys),
        Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(value => Math.round(value * unit * 100) / 100)
      // Passive forms may be painted on canvas. The decoder owns their names
      // and stored values; DOM inputs are not a second reader of PDF fields.
      const fields = (await page.pdfPage.getAnnotations({intent: 'display'}))
        .filter(field => {
          if (typeof field.fieldName !== 'string' || field.password || field.annotationFlags & 2) return false // PDF Hidden flag.
          const [x1, y1] = viewport.convertToViewportPoint(field.rect[0], field.rect[1])
          const [x2, y2] = viewport.convertToViewportPoint(field.rect[2], field.rect[3])
          return intersection(within, {left: box.left + Math.min(x1, x2) * box.width / viewport.width,
            top: box.top + Math.min(y1, y2) * box.height / viewport.height,
            right: box.left + Math.max(x1, x2) * box.width / viewport.width, bottom: box.top + Math.max(y1, y2) * box.height / viewport.height})
        }).slice(0, remainingFields).map(field => {
          const value = Array.isArray(field.fieldValue) ? field.fieldValue.map(String).join('\n') : String(field.fieldValue ?? '')
          return {name: field.fieldName.slice(0, 128), value: value.slice(0, 512), ...field.fieldName.length > 128 || value.length > 512 ? {truncated: true} : {}}
        })
      remainingFields -= fields.length
      selected.push({page: index + 1, rect, text: selectionText(within, page.div, 1024), ...fields.length ? {fields} : {}})
    }
    return {selectors: selected.slice(0, 8).map(page => ({type: 'FragmentSelector', value: `page=${page.page}&viewrect=${page.rect.join(',')}`,
      conformsTo: 'https://www.rfc-editor.org/rfc/rfc8118#section-3'})),
      view: {kind: input.kind, pages: selected.slice(0, 8), ...(selected.length > 8 ? {truncated: true} : {})}}
  })
  toolbar.className = 'pdf-controls'
  const navigation = element('div', 'Pages'), magnification = element('div', 'Magnification')
  navigation.className = magnification.className = 'control-group'
  const previous = button('Previous page', () => viewer.previousPage(), {icon: chevronLeft, parent: navigation})
  const page = element('input', 'Page', navigation)
  page.type = 'number'; page.min = '1'; page.value = '1'
  const count = element('span', 'Page count', navigation)
  const next = button('Next page', () => viewer.nextPage(), {icon: chevronRight, parent: navigation})
  button('Zoom out', () => viewer.decreaseScale(), {icon: zoomOut, parent: magnification})
  const zoom = element('select', 'Zoom', magnification)
  for (const [value, label] of [['page-width', 'Fit width'], ['page-fit', 'Fit page'], ...[50, 75, 100, 125, 150, 200].map(value => [String(value / 100), value + '%'])]) {
    const option = element('option', '', zoom)
    option.value = value; option.textContent = label
  }
  const custom = element('option', '', zoom)
  custom.hidden = true
  zoom.onchange = () => {viewer.currentScaleValue = zoom.value}
  button('Zoom in', () => viewer.increaseScale(), {icon: zoomIn, parent: magnification})
  const findBar = element('div', 'Find in PDF', document.body)
  findBar.id = 'find'; findBar.hidden = true; findBar.setAttribute('role', 'search')
  toolbar.after(findBar)
  const search = element('input', 'Find in document', findBar)
  search.type = 'search'; search.placeholder = 'Find in document'; search.autocomplete = 'off'
  const matches = element('span', 'Search results', findBar)
  matches.setAttribute('role', 'status')
  const searchFor = (again = false, previous = false) => bus.dispatch('find', {source: search, type: again ? 'again' : '', query: search.value,
    caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: previous, matchDiacritics: false})
  const previousMatch = button('Previous match', () => searchFor(true, true), {icon: chevronLeft, parent: findBar})
  const nextMatch = button('Next match', () => searchFor(true), {icon: chevronRight, parent: findBar})
  const showFind = shown => {
    findBar.hidden = !shown; toggleFind.setAttribute('aria-expanded', String(shown))
    if (shown) {search.focus(); search.select(); if (search.value) searchFor()}
    else {bus.dispatch('findbarclose', {source: search}); toggleFind.focus()}
  }
  const toggleFind = button('Find in document', () => showFind(findBar.hidden), {icon: searchIcon})
  toggleFind.setAttribute('aria-controls', findBar.id); toggleFind.setAttribute('aria-expanded', 'false')
  button('Close search', () => showFind(false), {icon: closeIcon, parent: findBar})
  search.oninput = () => searchFor()
  search.onkeydown = event => {if (event.key === 'Enter') {event.preventDefault(); searchFor(true, event.shiftKey)}}
  const showMatches = ({current, total}) => {
    matches.textContent = !search.value ? '' : total ? current + ' / ' + total : 'No results'
    previousMatch.disabled = nextMatch.disabled = !total
  }
  showMatches({current: 0, total: 0})
  bus.on('updatefindmatchescount', ({matchesCount}) => showMatches(matchesCount))
  bus.on('updatefindcontrolstate', ({state, matchesCount}) => {
    showMatches(matchesCount)
    if (state === FindState.PENDING) matches.textContent = 'Searching…'
    search.setAttribute('aria-invalid', String(state === FindState.NOT_FOUND))
  })
  const showPage = () => {
    page.value = String(viewer.currentPageNumber)
    previous.disabled = viewer.currentPageNumber <= 1; next.disabled = viewer.currentPageNumber >= viewer.pagesCount
  }
  page.onchange = () => {
    const value = Number(page.value)
    if (Number.isInteger(value) && value >= 1 && value <= viewer.pagesCount) viewer.currentPageNumber = value
    showPage()
  }
  bus.on('pagechanging', showPage)
  bus.on('scalechanging', ({scale, presetValue}) => {
    const value = presetValue || String(scale)
    if (![...zoom.options].some(option => option !== custom && option.value === value)) {custom.value = value; custom.textContent = Math.round(scale * 100) + '%'}
    zoom.value = value
  })
  window.addEventListener('keydown', event => {
    if (event.isComposing || event.defaultPrevented) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {event.preventDefault(); showFind(true)}
    else if (event.key === 'Escape' && !findBar.hidden) {event.preventDefault(); showFind(false)}
  }, {signal: lifetime.signal})
  const update = () => {
    // A retained preview has no viewport while hidden. Preserve its scale and
    // reading position until layout supplies an actual viewing area again.
    if (!container.clientWidth || !container.clientHeight || !viewer.pagesCount) return
    const scale = viewer.currentScaleValue || 'page-width'
    if (['page-width', 'page-fit'].includes(scale)) viewer.currentScaleValue = scale
    viewer.update()
  }
  const resize = new ResizeObserver(update)
  resize.observe(container)
  let location
  const remember = viewState(() => location && {page: location.pageNumber, scale: viewer.currentScaleValue, left: location.left, top: location.top})
  bus.on('updateviewarea', value => {location = value.location; remember()})
  bus.on('pagesinit', () => {
    const saved = input.viewState
    if (Number.isSafeInteger(saved?.page) && saved.page > 0 && Number.isFinite(saved.left) && Number.isFinite(saved.top)
      && typeof saved.scale === 'string' && (['page-width', 'page-fit'].includes(saved.scale) || Number(saved.scale) > 0 && Number.isFinite(Number(saved.scale)))) {
      viewer.currentScaleValue = saved.scale
      viewer.scrollPageIntoView({pageNumber: Math.min(saved.page, viewer.pagesCount), destArray: [null, {name: 'XYZ'}, saved.left, saved.top, null]})
    } else update()
    showPage()
  })
  bus.on('pagerendered', ({error}) => {
    if (error) {failure(error); return}
    status.hidden = true
    send({status: 'ready'})
  })
  class FileRange extends PDFDataRangeTransport {
    requestDataRange(begin, end) {void readBytes(begin, end - begin).then(bytes => this.onDataRange(begin, bytes), failure)}
  }
  const loading = getDocument({range: new FileRange(input.bytes, new Uint8Array(), true), rangeChunkSize: 262144,
    disableStream: true, disableAutoFetch: true, worker: engine,
    BinaryDataFactory, useWorkerFetch: false, useSystemFonts: false, enableXfa: false, stopAtErrors: true,
    cMapUrl: 'bundled/', standardFontDataUrl: 'bundled/', wasmUrl: 'bundled/', maxImageSize: 64 * 1024 * 1024})
  loading.onPassword = (update, reason) => {
    status.replaceChildren()
    const label = element('label', '', status)
    label.textContent = reason === PasswordResponses.INCORRECT_PASSWORD ? 'Incorrect password. Try again.' : 'This document requires a password.'
    const password = element('input', 'Document password', label)
    password.type = 'password'; password.autocomplete = 'off'
    const submit = element('button', 'Open document', status)
    submit.textContent = 'Open document'
    submit.onclick = () => {const value = password.value; password.value = ''; status.textContent = 'Opening document…'; send({status: 'opening'}); update(value)}
    send({status: 'password'})
  }
  // Closing and terminal failure have the same lifetime owner. A separate
  // pagehide handler left PDF work and observers alive after a reader error.
  onDispose(() => {resize.disconnect(); lifetime.abort(); void loading.destroy(); engine.destroy()})
  const pdfDocument = await loading.promise
  count.textContent = ' / ' + pdfDocument.numPages; page.max = String(pdfDocument.numPages)
  viewer.setDocument(pdfDocument); links.setDocument(pdfDocument); showPage()
}

async function spreadsheet() {
  const request = workerRequests(__SHEET_WORKER__, 'The spreadsheet parser')
  let selected = 0, row = 0, column = 0
  const bytes = await readBytes()
  const book = await request({operation: 'open', bytes: bytes.buffer, mediaType: input.mediaType}, [bytes.buffer])
  // A deleted sheet has no surviving viewport; do not apply its cell range to
  // whichever unrelated sheet now happens to be first.
  const saved = book.sheets.includes(input.viewState?.sheet) ? input.viewState : undefined
  if (saved) selected = book.sheets.indexOf(saved.sheet)
  if (Number.isSafeInteger(saved?.row) && saved.row >= 0) row = saved.row
  if (Number.isSafeInteger(saved?.column) && saved.column >= 0) column = saved.column
  const sheet = element('select', 'Worksheet')
  for (const [index, name] of book.sheets.entries()) {const option = element('option', '', sheet); option.value = String(index); option.textContent = name}
  const position = element('span', 'Visible cells'), table = new TableView('Worksheet cells'), viewport = table.viewport
  viewport.id = 'sheet'
  sheet.value = String(selected)
  let visible = {sheet: book.sheets[selected], row, column, columns: []}
  const remember = viewState(() => ({sheet: visible.sheet, row: visible.row, column: visible.column, left: viewport.scrollLeft, top: viewport.scrollTop}))
  let restoreScroll = true
  const note = document.getElementById('note')
  note.hidden = false; note.textContent = 'Stored cell values are shown. Formula results may be missing or out of date.'
  let revision = 0
  describeSelection(area => ({selectors: [], view: {kind: input.kind, sheet: visible.sheet,
    cells: table.describeCells(area, (cell, offset, index) => ({
      address: visible.columns[index] + (visible.row + offset + 1),
      value: cell.textContent, ...cell.title ? {formula: cell.title.slice(0, 128)} : {}}))}}))
  const draw = async () => {
    const current = ++revision
    const value = await request({operation: 'sheet', index: selected, row, column})
    if (current !== revision) return
    row = value.start.r; column = value.start.c
    table.render(book.sheets[selected], value.columns, value.rows, value.start.r,
      {text: cell => cell.value, title: cell => cell.formula ? '=' + cell.formula : ''})
    // A newer request can already be pending while the previous sheet is
    // visible. Selections and restore checkpoints describe the rendered page.
    visible = {sheet: book.sheets[selected], row, column, columns: value.columns}
    position.textContent = value.columns[0] + (value.start.r + 1) + '–' + value.columns.at(-1) + (value.end.r + 1)
    previousRows.disabled = value.start.r <= value.range.s.r; nextRows.disabled = value.end.r >= value.range.e.r
    previousColumns.disabled = value.start.c <= value.range.s.c; nextColumns.disabled = value.end.c >= value.range.e.c
    if (restoreScroll) {
      restoreScroll = false
      if (Number.isFinite(saved?.left)) viewport.scrollLeft = saved.left
      if (Number.isFinite(saved?.top)) viewport.scrollTop = saved.top
    }
    remember()
    status.hidden = true; send({status: 'ready'})
  }
  const change = action => () => {action(); void draw().catch(failure)}
  const previousRows = button('Previous rows', change(() => {row -= 100})), nextRows = button('Next rows', change(() => {row += 100}))
  const previousColumns = button('Previous columns', change(() => {column -= 50})), nextColumns = button('Next columns', change(() => {column += 50}))
  sheet.onchange = change(() => {selected = Number(sheet.value); row = 0; column = 0})
  await draw()
}

void (input.kind === 'pdf' ? pdf() : spreadsheet()).catch(failure)
