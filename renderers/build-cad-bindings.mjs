import {readFile} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {runInNewContext} from 'node:vm'

// Embind 3.1.69 emits factories for the kernel's fixed JS calling conventions.
// Compile those factories from the pinned vendor at build time so the viewer's
// sandbox never needs a JavaScript compiler or an unsafe-eval permission.
export function cadBindings(wasmBinary) {
  return {name: 'cad-bindings', setup(build) {
    build.onLoad({filter: /[/\\]occt-import-js[/\\]dist[/\\]occt-import-js\.js$/}, async ({path}) => {
      const directory = dirname(path), vendor = await readFile(path, 'utf8')
      const source = vendor.replaceAll('newFunc(Function,', 'binding(')
      if (source === vendor) throw new Error('Review the updated Open CASCADE binding generator.')
      const factories = new Map(), module = {exports: {}}
      runInNewContext(source, {module, exports: module.exports, console, TextDecoder, TextEncoder, setTimeout, clearTimeout, performance,
        binding(parameters) {
          factories.set(JSON.stringify(parameters), 'function(' + parameters.slice(0, -1).join(',') + '){' + parameters.at(-1) + '}')
          return Function(...parameters)
        }}, {filename: path})
      const kernel = await module.exports({wasmBinary})
      // Initialisation registers the public functions. Reading the vendor's cube
      // also registers the method caller used to exchange import parameters.
      const cube = await readFile(join(directory, '../test/testfiles/cube-10x10mm/Cube 10x10.stp'))
      if (!kernel.ReadStepFile(cube, {linearUnit: 'millimeter'}).success) throw new Error('Unable to prepare CAD bindings.')
      const entries = [...factories].map(([key, fn]) => '[' + JSON.stringify(key) + ',' + fn + ']')
      return {contents: 'const factories=new Map([' + entries.join(',') + ']);function binding(args){return factories.get(JSON.stringify(args))}\n' + source,
        loader: 'js', resolveDir: directory}
    })
  }}
}
