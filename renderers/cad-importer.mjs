import occt from 'occt-import-js'
import {ImporterOcct, Unit} from 'online-3d-viewer'
import {decompress} from '../shared/brotli.ts'

// The model worker already owns the deadline and bytes. Keep the vendor's assembly and
// face conversion while running its kernel locally inside this worker.
export class CadImporter extends ImporterOcct {
  async ImportContent(buffer, finish) {
    try {
      const kernel = await occt(typeof __OCCT_WASM__ === 'string' ? {wasmBinary: decompress(Uint8Array.fromBase64(__OCCT_WASM__))} : {})
      const bytes = new Uint8Array(buffer), options = {linearUnit: 'millimeter'}
      const result = this.extension === 'step' ? kernel.ReadStepFile(bytes, options) : kernel.ReadIgesFile(bytes, options)
      if (!result.success) throw new Error('Open CASCADE could not read this CAD file.')
      this.model.SetUnit(Unit.Millimeter)
      this.ImportResultJson(result, finish)
    } catch (error) {
      this.SetError(error.message)
      finish()
    }
  }
}
