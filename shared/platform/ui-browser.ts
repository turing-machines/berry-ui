import {UIOutbox, type UIScope} from '../ui-outbox.ts'
import {uiStorage} from './ui-storage.ts'
import {hasKeys, isObject} from '../../../utils/object.ts'
import {readSurface} from '../../../host/ui/surface.ts'
import type {Value} from '../../../runtime/memory/value.ts'
import {Semaphore} from '../../../utils/semaphore.ts'
import {responseFailure} from '../../../adapters/http/problem.ts'

// A browser view has the same retained-action client as Berry's
// embedded Surface. Its HTTP capability is bound to one publication by UIHost.
const requests = new Semaphore(1)
async function resource(command?: Value): Promise<unknown> {
  const signal = AbortSignal.timeout(35000), release = await requests.acquire(signal)
  try {
    // Opening several panes must not turn a burst of observations into refused
    // input. Only HTTP exchange is ordered here; accepted agent work runs independently.
    const response = await fetch(new URL('api/resource', location.href), {signal,
      ...(command === undefined ? {} : {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(command)})})
    if (!response.ok) throw await responseFailure('runtime', response)
    return await response.json()
  } finally {release()}
}
let opening: Promise<{box: UIOutbox; document: {source: UIScope['source']; initial: Value}}> | undefined
let lease: ReturnType<typeof setTimeout> | undefined
let closed = false
addEventListener('pagehide', () => {closed = true; clearTimeout(lease)})
function renew(): void {
  if (closed) return
  lease = setTimeout(() => {
    void resource().then(renew).catch(error => {
      window.dispatchEvent(new CustomEvent('berry-ui-error', {detail: error}))
    })
  }, 30000)
}
export async function request(command: unknown): Promise<unknown> {
  const {box, document} = await (opening ??= resource().then(value => {
    if (!isObject(value) || !hasKeys(value, ['runtimeId', 'generation', 'source', 'initial']) || typeof value.runtimeId !== 'string'
      || !Number.isSafeInteger(value.generation)) throw new Error('Invalid interface identity')
    const source = readSurface(value.source)
    renew()
    return {box: new UIOutbox(uiStorage, {runtimeId: value.runtimeId, generation: Number(value.generation), source}, resource),
      document: {source, initial: value.initial as Value}}
  }))
  if (isObject(command) && command.operation === 'document' && hasKeys(command, ['operation'])) return document
  if (!isObject(command) || command.operation !== 'revision' || !hasKeys(command, ['operation', 'source', 'command']))
    throw new Error('Invalid interface command')
  const source = readSurface(command.source)
  if (isObject(command.command) && command.command.operation === 'attach_files') {
    if (source.surface !== document.source.surface || source.revision !== document.source.revision)
      throw new Error('This document revision is no longer current')
    const files = command.command.files
    if (!Array.isArray(files) || !files.length || files.some(item => !isObject(item) || !(item.file instanceof Blob) || typeof item.filename !== 'string'))
      throw new Error('Choose files from this browser')
    const parts = []
    for (const item of files) {
      const response = await fetch(new URL('api/files', location.href), {method: 'POST', body: item.file,
        headers: {'content-type': item.file.type || 'application/octet-stream', 'x-berry-filename': encodeURIComponent(item.filename),
          'x-berry-ui-source': JSON.stringify(source)},
        signal: AbortSignal.timeout(300000)})
      if (!response.ok) throw await responseFailure('runtime', response)
      parts.push(await response.json())
    }
    return parts
  }
  // UIOutbox refuses sources it never opened and retains exact request IDs.
  // It does not silently replay pending writes after navigation or reload.
  return box.handle(command.command, source)
}
