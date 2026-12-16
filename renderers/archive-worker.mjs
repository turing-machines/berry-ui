import {Archive} from '../../adapters/archive/archive.ts'

let archive
self.onmessage = async ({data}) => {
  const {id, operation} = data
  try {
    if (operation === 'open') {
      if (archive) throw new Error('This archive reader already owns a file.')
      archive = new Archive(new Uint8Array(data.bytes), data.mediaType, data.filename)
      self.postMessage({id, value: {entries: await archive.entries()}})
      return
    }
    if (operation !== 'read' || !archive) throw new Error('This archive is unavailable.')
    const value = await archive.read(data.index, data.password)
    self.postMessage({id, value}, value.bytes ? [value.bytes.buffer] : [])
  } catch (error) {self.postMessage({id, error: error instanceof Error ? error.message : String(error)})}
}
