import {cp, mkdir, readFile, writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {dirname, join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {browserBuild} from '../renderers/browser-build.mjs'
import {licenseNotices} from './license-notices.mjs'
import {groups, specimen} from '../catalog/specimens.mjs'

// Web entry points share chunks so a provider and a component always use the
// same React context. Metro selects native controls and registers their assets.
export async function buildComponentPackage(root, stage, entries, identities, files) {
  const entryPoints = Object.values(entries).map(file => file + '.ts')
  const shared = {absWorkingDir: root, format: 'esm', jsx: 'automatic', bundle: true, metafile: true, splitting: true}
  const web = await build({...browserBuild, ...shared, entryPoints, outdir: join(stage, 'web'), write: true,
    alias: {'react-native': 'react-native-web'}, external: ['react', 'react-dom', 'react-native-web']})
  const native = await build({...shared, entryPoints: [entryPoints[0]], outdir: join(stage, 'native'),
    format: 'cjs', splitting: false, outExtension: {'.js': '.cjs'},
    platform: 'neutral', packages: 'external', resolveExtensions: ['.native.tsx', '.native.ts', '.tsx', '.ts', '.js', '.json'],
    loader: {'.ttf': 'copy', '.png': 'copy'}})
  const catalog = 'berry-ui/catalog/'
  const {diagramScript} = await import('../shared/generated/diagram-assets.ts')

  const types = join(stage, 'types'), config = join(dirname(stage), 'types.json')
  const sharedModules = join(root, 'berry-ui/shared/node_modules')
  const rendererModules = join(root, 'berry-ui/renderers/node_modules')
  await writeFile(config, JSON.stringify({compilerOptions: {target: 'ESNext', module: 'ESNext', moduleResolution: 'bundler',
    jsx: 'react-jsx', strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true,
    resolveJsonModule: true, allowImportingTsExtensions: true, declaration: true, emitDeclarationOnly: true,
    rootDir: root, outDir: types, skipLibCheck: true, types: ['node'], typeRoots: [join(root, 'node_modules/@types')],
    paths: {react: [join(sharedModules, '@types/react')], 'react/*': [join(sharedModules, '@types/react/*')],
      'react-dom': [join(sharedModules, '@types/react-dom')],
      'markdown-it-footnote': [join(sharedModules, '@types/markdown-it-footnote')],
      '*': [join(sharedModules, '*'), join(rendererModules, '*')]}},
    files: [...entryPoints, 'berry-ui/shared/assets.d.ts'].map(file => join(root, file))}))
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', config], {timeout: 120000, stdio: 'inherit'})
  // IconName is inferred from the catalog's JSON keys in TypeScript.
  await mkdir(join(types, 'berry-ui/shared/ui'), {recursive: true})
  await cp(join(root, 'berry-ui/shared/ui/file-icons.json'), join(types, 'berry-ui/shared/ui/file-icons.json'))
  const exports = Object.fromEntries(Object.entries(entries).map(([id, source]) => [id, {
    types: './types/' + source + '.d.ts', ...(id === '.' && {'react-native': './native/index.cjs'}),
    default: './web/' + source.split('/').at(-1) + '.js',
  }]))
  exports['./diagram'] = './catalog/' + diagramScript.replace(/^\.\//, '')
  await cp(join(root, 'berry-ui/host/json-render/dist/catalog.json'), join(stage, 'catalog.json'))
  exports['./catalog'] = './catalog.json'
  const gallery = join(stage, 'catalog')
  const catalogFiles = files.filter(path => path.startsWith(catalog))
  for (const path of catalogFiles) await cp(join(root, path), join(gallery, path.slice(catalog.length)))
  await cp(join(root, 'berry-ui/shared/assets/icon.png'), join(gallery, 'icon.png'))
  const {documentScripts} = await import('../shared/platform/document-runtime.ts')
  for (const script of new Set([diagramScript, ...Object.values(documentScripts)])) {
    await cp(join(root, 'berry-ui/host/dist', script), join(gallery, script))
    if (script !== diagramScript) exports['./assets/' + script.replace(/^\.\//, '')] = './catalog/' + script.replace(/^\.\//, '')
  }
  const {catalog: installed} = await import('../host/json-render/catalog.ts')
  const {jsonRenderFiles} = await import('../host/json-render/html.ts')
  const {uiAppearance} = await import('../shared/html.ts')
  const names = Object.values(groups).flatMap(group => Object.keys(group))
  if (JSON.stringify(names.sort()) !== JSON.stringify(Object.keys(installed.descriptor.components).sort()))
    throw new Error('Each installed agent component needs exactly one categorized showcase example')
  const preview = join(gallery, 'preview')
  await mkdir(join(preview, 'api'), {recursive: true})
  const written = new Set()
  for (const group of Object.values(groups)) for (const [name, props] of Object.entries(group)) {
    const document = jsonRenderFiles(Buffer.from(JSON.stringify({catalogId: installed.descriptor.id,
      catalogVersion: installed.descriptor.version, spec: specimen(name, props)})), installed)
    if (document.actions.length) throw new Error(name + ' requests a runtime tool in a standalone showcase')
    for (const file of document.files) {
      const path = file.path === document.index ? name + '.html' : file.path
      if (written.has(path)) continue
      await writeFile(join(preview, path), file.bytes)
      written.add(path)
    }
  }
  const workspace = await build({...browserBuild, absWorkingDir: root, entryPoints: ['berry-ui/scripts/catalog-workspace.js'],
    banner: {js: uiAppearance}, outfile: join(preview, 'api/client.js'), format: 'iife', write: true})
  const packageInputs = [...[web, native, workspace].flatMap(result => Object.keys(result.metafile.inputs)),
    'berry-ui/README.md', 'berry-ui/shared/assets/icon.png', 'berry-ui/host/json-render/dist/catalog.json',
    ...catalogFiles]
  for (const input of new Set(packageInputs)) {
    const path = input.split(' with {')[0]
    if (!path.includes('node_modules/')) identities[path] = createHash('sha256').update(await readFile(join(root, path))).digest('hex')
  }
  await cp(join(root, 'berry-ui/README.md'), join(stage, 'README.md'))
  const imports = Object.fromEntries(Object.entries(entries).map(([id]) =>
    [id === '.' ? '@berry/ui' : '@berry/ui/' + id.slice(2), join(stage, exports[id].default)]))
  // Component and provider names come from the public entry points that were
  // just built. The showcase supplies a specimen for each exported view.
  const views = Object.values(web.metafile.outputs).filter(output => output.entryPoint)
    .flatMap(output => output.exports.filter(name => /^[A-Z]/.test(name))).sort()
  const example = await build({...browserBuild, absWorkingDir: root, entryPoints: ['berry-ui/catalog/gallery.jsx'],
    define: {...browserBuild.define, BERRY_REACT_VIEWS: JSON.stringify(views)},
    alias: {...browserBuild.alias, ...imports, '@berry/ui/catalog': join(stage, 'catalog.json')},
    outfile: join(gallery, 'gallery.js'), write: true, format: 'esm'})
  const notices = await licenseNotices([web.metafile.inputs, example.metafile.inputs], pathToFileURL(join(root, 'package.json')))
  const icons = join(root, 'berry-ui/shared/assets/icons')
  await writeFile(join(stage, 'NOTICES.txt'), [notices, await readFile(join(icons, 'LICENSE')), await readFile(join(icons, 'MATERIAL-LICENSE')),
    await readFile(join(root, 'berry-ui/host/dist/preview-licenses.txt'))].join('\n\n'))
  // The consuming app supplies one React instance and its platform renderer.
  const peerDependencies = {react: '^19.2.0', 'react-dom': '^19.2.0', 'react-native-web': '^0.21.2',
    'react-native': '~0.86.0', '@expo/vector-icons': '^15.0.2', 'react-native-safe-area-context': '~5.7.0',
    expo: '^57.0.0', 'expo-audio': '~57.0.5', 'expo-video': '~57.0.5', 'expo-crypto': '~57.0.3', 'expo-file-system': '~57.0.7'}
  return {exports, peerDependencies, peerDependenciesMeta: Object.fromEntries(Object.keys(peerDependencies)
    .filter(name => name !== 'react').map(name => [name, {optional: true}]))}
}
