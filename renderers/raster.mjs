import {ConfigurationFiles, initializeImageMagick, ImageMagick, MagickImageCollection, MagickReadSettings, MagickFormat, ResourceLimits} from '@imagemagick/magick-wasm'
import {mediaFormat} from '../../utils/file-format.ts'

// One worker owns one immutable source. The viewer terminates it on close or
// deadline: synchronous vendor decoders cannot observe an AbortSignal.
let source, format, frames
const maxFrames = 64
// The shared descriptor owns file identity; the decoder owns vendor names and
// admission policy. No ImageMagick configuration belongs in global metadata.
const decoders = {heic: 'HEIC', heif: 'HEIF', tif: 'TIFF', psd: 'PSD', psb: 'PSB', jp2: 'JP2', jxl: 'JXL', tga: 'TGA'}
async function initialize(format) {
  const configuration = ConfigurationFiles.default
  // Only the admitted decoder and PNG output are usable. Pseudo-formats,
  // external delegates and indirect file reads have no preview authority.
  configuration.policy.data = '<policymap><policy domain="delegate" rights="none" pattern="*"/><policy domain="filter" rights="none" pattern="*"/><policy domain="path" rights="none" pattern="@*"/><policy domain="coder" rights="none" pattern="*"/><policy domain="coder" rights="read" pattern="' + format + '"/><policy domain="coder" rights="write" pattern="PNG"/></policymap>'
  await initializeImageMagick(Uint8Array.from(atob(__IMAGE_WASM__), value => value.charCodeAt(0)), configuration)
  ResourceLimits.width = 16384n
  ResourceLimits.height = 16384n
  ResourceLimits.area = 64n * 1024n ** 2n
  ResourceLimits.memory = 256n * 1024n ** 2n
  ResourceLimits.maxMemoryRequest = 256n * 1024n ** 2n
  ResourceLimits.disk = 0n
  ResourceLimits.maxProfileSize = 4n * 1024n ** 2n
}
const dimensions = image => {
  if (image.width < 1 || image.height < 1 || image.width * image.height > 64 * 1024 ** 2) throw new Error('This image exceeds the preview pixel allowance.')
  return {width: image.width, height: image.height}
}
self.onmessage = async ({data}) => {
  const {id, operation} = data
  try {
    if (operation === 'open') {
      if (source) throw new Error('This image reader already owns a file.')
      format = decoders[mediaFormat(data.mediaType, data.filename).extensions[0]]
      if (!format) throw new Error('The image decoder is unavailable.')
      source = new Uint8Array(data.bytes)
      await initialize(format)
      // Use the decoder for the canonical format. Never guess another parser
      // when the declared decoder rejects the file.
      const metadata = MagickImageCollection.create()
      try {
        // Photoshop entries are layers. Preview its saved composite rather
        // than presenting those layers as independent pages or animation frames.
        // ImageMagick's listLength resource does not bound ping(). Ask for one
        // extra entry and reject overflow instead of silently truncating pages.
        metadata.ping(source, new MagickReadSettings({format, frameCount: format === 'PSD' || format === 'PSB' ? 1 : maxFrames + 1}))
        if (metadata.length > maxFrames) throw new Error('This file exceeds the preview allowance of ' + maxFrames + ' images.')
        frames = Array.from(metadata, dimensions)
      } finally {metadata.dispose()}
      if (!frames.length) throw new Error('This file contains no images.')
      self.postMessage({id, value: {frames}})
      return
    }
    if (operation !== 'frame' || !source || !Number.isSafeInteger(data.index) || !frames?.[data.index]) throw new Error('This image is unavailable.')
    const value = ImageMagick.read(source, new MagickReadSettings({format, frameIndex: data.index, frameCount: 1}), image => {
      image.autoOrient()
      const size = dimensions(image)
      return image.write(MagickFormat.Png, bytes => ({...size, bytes: new Uint8Array(bytes)}))
    })
    self.postMessage({id, value}, [value.bytes.buffer])
  } catch (error) {self.postMessage({id, error: error instanceof Error ? error.message : String(error)})}
}
