import {prepareModel} from './model.mjs'

// One immutable file, one result. document-view owns the deadline and close;
// completing this worker also releases vendor object URLs and parsed geometry.
self.onmessage = async ({data}) => {
  try {
    const value = await prepareModel(new Uint8Array(data.bytes), data.mediaType, data.filename)
    self.postMessage({id: data.id, value}, [value.bytes.buffer])
  } catch (error) {self.postMessage({id: data.id, error: error instanceof Error ? error.message : String(error)})}
  finally {self.close()}
}
