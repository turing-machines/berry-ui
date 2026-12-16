import {ImporterObj, ImporterStl, ImporterPly, ImporterOff, ImporterGltf, ImporterThreeWrl,
  RGBColor, TextureMap, CheckModel, GetBoundingBox, CalculateSurfaceArea, ExporterGltf, ExporterModel, FileFormat} from 'online-3d-viewer'
import {CadImporter} from './cad-importer.mjs'
import {mediaFormat} from '../../utils/file-format.ts'

export const modelLimits = {triangles: 500000, vertices: 1500000, nodes: 4096, depth: 128, meshes: 4096, materials: 2048,
  textures: 64, texturePixels: 64 * 1024 ** 2, bytes: 64 * 1024 ** 2, missing: 64}
const parsers = {obj: ImporterObj, stl: ImporterStl, ply: ImporterPly, off: ImporterOff, gltf: ImporterGltf, glb: ImporterGltf, wrl: ImporterThreeWrl, step: CadImporter, iges: CadImporter}

// The vendor owns parsing and GLB serialization. Original bytes never reach
// the visualizer: only admitted geometry and decoded textures cross the worker
// boundary. GLB is a derived preview; the host still downloads the source file.
export function prepareModel(bytes, mediaType, filename = '') {
  const format = mediaFormat(mediaType, filename), extension = format.extensions[0]
  const Parser = format.preview === 'model' && parsers[extension]
  if (!Parser) throw new Error('This 3D format cannot be previewed.')
  const parser = new Parser(), missing = new Set()
  return new Promise((resolve, reject) => {
    parser.Import(filename, extension, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), {
      getDefaultLineMaterialColor: () => new RGBColor(100, 100, 100),
      getDefaultMaterialColor: () => new RGBColor(90, 145, 220),
      getFileBuffer(path) {
        // A path inside a model is a reference, never a grant to read a sibling
        // file or URL. Preserve the full label; basename matching aliases inputs.
        if (typeof path !== 'string' || path.length > 4096 || missing.size >= modelLimits.missing)
          throw new Error('This model exceeds the related-file preview allowance.')
        missing.add(path)
        return null
      },
      onSuccess() {
        // ImporterBase clears itself after this callback. Capture its result
        // before asynchronous texture validation; never consult a cleared parser.
        const model = parser.GetModel(), up = parser.GetUpDirection()
        void admit(model).then(info => new Promise(done => {
          new ExporterGltf().Export(new ExporterModel(model), FileFormat.Binary, files => {
            const buffer = files[0]?.GetBufferContent()
            if (!buffer || files.length !== 1 || buffer.byteLength > modelLimits.bytes)
              throw new Error('This model exceeds the preview geometry allowance.')
            const unit = Parser === CadImporter ? 'mm' : Parser === ImporterGltf ? 'm' : 'model units'
            done({...info, unit, up, missing: [...missing], bytes: new Uint8Array(buffer)})
          })
        })).then(resolve, reject)
      },
      onError() {reject(new Error(String(parser.GetErrorMessage() || 'This file contains no supported 3D geometry.')
        + (missing.size ? ' Missing related files: ' + [...missing].join(', ') : '')))},
      onComplete() {parser.Clear()},
    })
  })
}

async function admit(model) {
  const overflow = () => {throw new Error('This model exceeds the preview geometry allowance.')}
  if (model.MeshCount() > modelLimits.meshes || model.MaterialCount() > modelLimits.materials) overflow()
  const nodes = [{node: model.GetRootNode(), depth: 0}], visited = new Set()
  let instances = 0
  while (nodes.length) {
    const {node, depth} = nodes.pop()
    if (depth > modelLimits.depth || visited.has(node) || visited.size === modelLimits.nodes) overflow()
    visited.add(node)
    if (!node.GetTransformation().GetMatrix().Get().every(Number.isFinite)) throw new Error('The model contains invalid coordinates.')
    instances += node.GetMeshIndices().length
    if (instances > modelLimits.nodes || nodes.length + node.ChildNodeCount() > modelLimits.nodes) overflow()
    for (let index = 0; index < node.ChildNodeCount(); index++) nodes.push({node: node.GetChildNode(index), depth: depth + 1})
  }
  const vertices = model.VertexCount(), triangles = model.TriangleCount()
  if (vertices > modelLimits.vertices || triangles > modelLimits.triangles) overflow()
  let storedVertices = 0, storedTriangles = 0
  for (let index = 0; index < model.MeshCount(); index++) {
    const mesh = model.GetMesh(index)
    storedVertices += mesh.VertexCount()
    storedTriangles += mesh.TriangleCount()
    if (storedVertices > modelLimits.vertices || storedTriangles > modelLimits.triangles) overflow()
    // The vendor checks NaN and reference ranges, but permits Infinity and
    // fractional indices. GLB stores Float32 coordinates and integer indices;
    // admission must preserve valid values across that representation change.
    for (const [count, get] of [[mesh.VertexCount(), i => mesh.GetVertex(i)],
      [mesh.NormalCount(), i => mesh.GetNormal(i)], [mesh.TextureUVCount(), i => mesh.GetTextureUV(i)]]) {
      if (count > modelLimits.vertices) overflow()
      for (let i = 0; i < count; i++) if (!Object.values(get(i)).every(value => Number.isFinite(Math.fround(value))))
        throw new Error('The model contains invalid coordinates.')
    }
    for (let i = 0; i < mesh.TriangleCount(); i++)
      if (Object.entries(mesh.GetTriangle(i)).some(([key, value]) => key !== 'curve' && value !== null && !Number.isInteger(value)))
        throw new Error('The model contains invalid geometry references.')
  }
  if (!CheckModel(model)) throw new Error('The model contains invalid geometry.')
  const bounds = GetBoundingBox(model)
  const values = [bounds.min.x, bounds.min.y, bounds.min.z, bounds.max.x, bounds.max.y, bounds.max.z]
  if (!values.every(value => Number.isFinite(Math.fround(value)))) throw new Error('The model contains invalid coordinates.')
  if (!(triangles > 0) || !values.slice(3).some((value, index) => value > values[index]))
    throw new Error('This file contains no visible 3D surfaces.')
  const textures = new Map()
  let pixels = 0, textureBytes = 0
  for (let index = 0; index < model.MaterialCount(); index++) {
    for (const texture of Object.values(model.GetMaterial(index))) {
      if (!(texture instanceof TextureMap) || !texture.IsValid()) continue
      if (!textures.has(texture.buffer)) {
        textureBytes += texture.buffer.byteLength
        if (textures.size === modelLimits.textures || textureBytes > modelLimits.bytes) overflow()
        const extension = texture.name.split('.').at(-1).toLowerCase()
        if (!['png', 'jpg', 'jpeg'].includes(extension)) throw new Error('This model uses an unsupported embedded texture format.')
        const bitmap = await createImageBitmap(new Blob([texture.buffer]))
        try {
          pixels += bitmap.width * bitmap.height
          if (pixels > modelLimits.texturePixels) throw new Error('This model exceeds the preview texture allowance.')
        } finally {bitmap.close()}
        textures.set(texture.buffer, 'texture-' + textures.size + '.' + (extension === 'jpg' ? 'jpeg' : extension))
      }
      // The vendor exporter deduplicates by basename. Derived ordinal labels
      // preserve distinct buffers and emit the registered JPEG media subtype.
      texture.name = textures.get(texture.buffer)
    }
  }
  const size = [bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z]
  return {vertices, triangles, meshes: model.MeshCount(), instances, textures: textures.size, size, area: CalculateSurfaceArea(model)}
}
