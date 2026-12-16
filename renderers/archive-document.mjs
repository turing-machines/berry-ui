import {input, status, content, send, failure, element, button, workerRequests, readBytes, viewState} from './document-view.mjs'
import {encodeBase64} from '../../utils/base64.ts'
import {fileFormat} from '../../utils/file-format.ts'

async function archiveDocument() {
  const request = workerRequests(__ARCHIVE_WORKER__, 'The archive reader')
  const bytes = await readBytes()
  const {entries} = await request({operation: 'open', bytes: bytes.buffer, mediaType: input.mediaType, filename: input.filename}, [bytes.buffer])
  const search = element('input', 'Search archive')
  search.type = 'search'; search.placeholder = 'Search files'
  const count = element('span', 'Archive entries')
  const viewport = element('div', '', content)
  Object.assign(viewport.style, {position: 'absolute', inset: '0', overflow: 'auto'})
  // Passwords and pending entry opens are decoder input, never view state.
  viewState(() => ({query: search.value, top: viewport.scrollTop, left: viewport.scrollLeft}))
  const table = element('table', 'Archive contents', viewport)
  const header = element('tr', '', element('thead', '', table))
  for (const name of ['Name', 'Bytes', 'Type']) element('th', '', header).textContent = name
  const body = element('tbody', '', table), rows = [], controls = []
  // Password entry is local decoder input. A passive frame has no form-submit
  // authority; granting allow-forms would broaden every document's sandbox.
  const passwordPanel = element('div', 'Encrypted archive entry')
  passwordPanel.hidden = true
  const label = element('label', '', passwordPanel)
  label.textContent = 'Archive password '
  const password = element('input', 'Archive password', label)
  password.type = 'password'; password.autocomplete = 'off'
  const unlock = button('Open encrypted file', () => {if (selected) void read(selected)}, {parent: passwordPanel})
  let selected, busy = false
  const read = async entry => {
    if (busy) return
    selected = entry; busy = true
    controls.forEach(control => {control.disabled = true}); unlock.disabled = true
    status.hidden = false; status.setAttribute('role', 'status'); status.textContent = 'Opening ' + entry.name + '…'
    send({status: 'opening'})
    try {
      const result = await request({operation: 'read', index: entry.index, password: password.value || undefined})
      if (result.password) {
        passwordPanel.hidden = false
        status.textContent = password.value ? 'Incorrect password. Try again.' : 'Enter the password to open this file.'
        send({status: 'password'}); password.focus()
      } else {
        passwordPanel.hidden = true; password.value = ''; status.hidden = true
        send({status: 'file', part: {raw: encodeBase64(result.bytes), filename: result.name,
          mediaType: fileFormat(result.name)?.mediaTypes[0] ?? 'application/octet-stream'}})
      }
    } catch (error) {
      failure(error, {terminal: false})
    } finally {busy = false; unlock.disabled = false; controls.forEach((control, index) => {control.disabled = !entries[index].readable || !input.openFiles})}
  }
  password.onkeydown = event => {if (event.key === 'Enter') {event.preventDefault(); if (selected) void read(selected)}}
  for (const entry of entries) {
    const row = element('tr', '', body), cell = element('td', '', row)
    const open = button('Open ' + entry.name, () => {password.value = ''; passwordPanel.hidden = true; void read(entry)}, {parent: cell})
    open.textContent = entry.name; open.disabled = !entry.readable || !input.openFiles
    element('td', '', row).textContent = entry.bytes === undefined ? 'Unknown' : String(entry.bytes)
    element('td', '', row).textContent = entry.kind === 'directory' ? 'Folder' : entry.kind === 'link' ? 'Link' : entry.kind === 'special' ? 'Special file'
      : !entry.readable ? 'Too large to preview' : entry.encrypted ? 'Encrypted file' : 'File'
    controls.push(open); rows.push(row)
  }
  const filter = () => {
    const query = search.value.toLowerCase()
    rows.forEach((row, index) => {row.hidden = !entries[index].name.toLowerCase().includes(query)})
    count.textContent = rows.filter(row => !row.hidden).length + ' / ' + entries.length
  }
  if (typeof input.viewState?.query === 'string') search.value = input.viewState.query
  search.oninput = filter; filter()
  if (Number.isFinite(input.viewState?.top)) viewport.scrollTop = input.viewState.top
  if (Number.isFinite(input.viewState?.left)) viewport.scrollLeft = input.viewState.left
  status.hidden = true
  send({status: 'ready'})
}
void archiveDocument().catch(failure)
