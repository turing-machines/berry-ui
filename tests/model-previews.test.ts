import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {modelPreviews, refusedModelPreviews} from '../../tests/fixtures/model-previews.ts'
import {fileFormat} from '../../utils/file-format.ts'

const {prepareModel} = await import(new URL('../renderers/model.mjs', import.meta.url).href)
const open = (name: string, bytes: Buffer) => prepareModel(bytes, fileFormat(name)!.mediaTypes[0], name)

test('STEP and IGES retain physical units and equivalent tessellated geometry', async () => {
  for (const name of ['Cube 10x10.stp', 'Cube 10x10.igs']) {
    const bytes = await readFile(new URL('../renderers/node_modules/occt-import-js/test/testfiles/cube-10x10mm/' + name, import.meta.url))
    const model = await open(name, bytes)
    assert.equal(model.unit, 'mm')
    assert.deepEqual(model.size, [10, 10, 10])
    assert.equal(model.area, 600)
  }
})

test('model decoders preserve geometry and originals while producing self-contained GLB', async () => {
  for (const [name, fixture] of Object.entries(modelPreviews)) {
    if (fixture.browser) continue // VRML and actual texture decoding are exercised in both browser and packaged journeys.
    const original = Buffer.from(fixture.bytes), result = await open(name, fixture.bytes), bytes = Buffer.from(result.bytes)
    assert.equal(result.triangles, fixture.triangles, name)
    assert.equal(result.meshes, fixture.meshes, name)
    assert.deepEqual(fixture.bytes, original, name)
    assert.equal(bytes.readUInt32LE(0), 0x46546c67)
    assert.equal(bytes.readUInt32LE(4), 2)
    assert.equal(bytes.readUInt32LE(8), bytes.length)
    const json = bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()
    assert.doesNotMatch(json, /"uri"\s*:/, 'The visualizer cannot gain a related-file loading path')
    const model = JSON.parse(json)
    const instances = model.nodes.filter((node: {mesh?: number}) => node.mesh !== undefined)
    const triangleCount = instances.flatMap((node: {mesh: number}) => model.meshes[node.mesh].primitives)
      .reduce((count: number, primitive: {indices: number}) => count + model.accessors[primitive.indices].count / 3, 0)
    assert.equal(triangleCount, fixture.triangles, name)
    if (name === 'instances.gltf') {
      assert.equal(model.meshes.length, 1, 'Shared geometry stays shared')
      assert.deepEqual(instances.map((node: {matrix: number[]}) => node.matrix), [-2, 2].map(x => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1]), 'Instance transforms survive conversion')
    }
  }
})
test('unusable geometry and missing buffers fail without falling back to another format', async () => {
  for (const [name, bytes] of Object.entries(refusedModelPreviews)) {
    if (name.endsWith('.wrl') || name === 'broken-texture.gltf') continue
    await assert.rejects(open(name, bytes), Error, name)
  }
  assert.throws(() => prepareModel(modelPreviews['tetra.glb']!.bytes, 'application/json', 'part.glb'), /cannot be previewed/)
})
