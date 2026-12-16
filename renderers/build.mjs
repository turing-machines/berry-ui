import {mkdir,writeFile,readFile,unlink} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {buildPreviews} from './build-previews.mjs'
import previews from './previews.json' with {type: 'json'}
import {describeCatalog} from './catalog.mjs'
import {browserBuild} from './browser-build.mjs'
import {licenseNotices} from '../scripts/license-notices.mjs'

import {cachedBuild, sourceOnly} from '../../scripts/build-cache.ts'
import {uiOutputs} from '../../scripts/ui-outputs.ts'
import {fingerprint} from '../../scripts/file-fingerprint.ts'
import {guardWorkload} from '../../scripts/workload.ts'
import {defaultStyle, resolveStyle, styleVariables} from '../shared/ui/styles.ts'

await guardWorkload()
const root = fileURLToPath(new URL('../../', import.meta.url))
const workingDirectory = fileURLToPath(new URL('./', import.meta.url))
// A clean checkout has no generated public directory yet. All invocations,
// including direct ones, enter the same guarded, content-verified build.
const serverAssets = new URL('../host/dist/', import.meta.url)
await mkdir(serverAssets, {recursive: true})
// esbuild produces shared assets without Expo's public environment transform.
await cachedBuild({name: 'ui', root, expoPublic: false,
  inputs: digest => fingerprint(root, ['berry-ui/renderers', 'berry-ui/scripts/license-notices.mjs', 'berry-ui/shared', 'sdk/client', 'host/ui', 'adapters/clock', 'adapters/content', 'adapters/a2ui/forms.ts', 'adapters/a2ui/data.ts', 'runtime/memory', 'utils',
    'scripts/ui-outputs.ts', 'adapters/http/problem.ts', 'adapters/archive', 'adapters/archive/node_modules/.package-lock.json', 'adapters/pdf/package.json', 'adapters/pdf/package-lock.json', 'adapters/pdf/node_modules/.package-lock.json', 'berry-ui/renderers/node_modules/.package-lock.json'],
    path => !path.endsWith('/node_modules/.package-lock.json') && sourceOnly(path), digest),
  outputs: uiOutputs,
  async build() {
    for (const old of ['attachments.js', 'drag-drop.js']) await unlink(new URL(old, serverAssets)).catch(error => {if (error.code !== 'ENOENT') throw error})
    for (const [source, name] of [['@xterm/xterm/lib/xterm.js', 'xterm.js'], ['@xterm/xterm/css/xterm.css', 'xterm.css'], ['@xterm/addon-fit/lib/addon-fit.js', 'addon-fit.js']])
      await writeFile(new URL(name, serverAssets), await readFile(new URL('node_modules/' + source, import.meta.url)))
    const destination=new URL('../host/json-render/dist/',import.meta.url)
    await mkdir(destination,{recursive:true})
    await build({absWorkingDir:workingDirectory,entryPoints:['../shared/drag-drop.ts'],outfile:fileURLToPath(new URL('berry-drag-drop.js',serverAssets)),bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022'})
    await build({absWorkingDir:workingDirectory,entryPoints:['../shared/platform/ui-browser.ts'],outfile:fileURLToPath(new URL('berry-ui-browser.js',serverAssets)),bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022'})
    await build({absWorkingDir:workingDirectory,entryPoints:[fileURLToPath(new URL('stream.mjs',import.meta.url))],outfile:fileURLToPath(new URL('stream.js',destination)),bundle:true,minify:true,format:'esm',platform:'neutral',target:'es2022'})
    await writeFile(new URL('stream.d.ts',destination),'export function parseSpecStreamLine(line:string): {op:string;path:string;from?:string;value?:unknown} | null\nexport function applySpecStreamPatch(target:Record<string,unknown>,patch:unknown):Record<string,unknown>\n')
    const reactBundle=browserBuild
    const result=await build({...reactBundle,entryPoints:['client.jsx'],format:'iife',legalComments:'eof'})
    await writeFile(new URL('client.js',destination),result.outputFiles[0].contents)
    const css=spawnSync(process.execPath,['node_modules/@tailwindcss/cli/dist/index.mjs','-i','style.css','-o',fileURLToPath(new URL('style.css',destination)),'--minify'],{cwd:new URL('.',import.meta.url),stdio:'inherit',timeout:60000})
    if(css.status!==0)throw Error('UI catalog CSS build failed')
    const cssFile=new URL('style.css',destination), defaults=styleVariables(resolveStyle(defaultStyle,'light','web'))
    await writeFile(cssFile,':root{'+Object.entries(defaults).map(([key,value])=>key+':'+value).join(';')+'}\n'+await readFile(cssFile,'utf8'))
    const descriptor=describeCatalog()
    const hash=createHash('sha256').update(JSON.stringify(descriptor)).update(result.outputFiles[0].contents).update(await readFile(new URL('style.css',destination))).update(await readFile(new URL('stream.js',destination))).digest('hex')
    await writeFile(new URL('catalog.json',destination),JSON.stringify({...descriptor,version:hash}))
    console.log(`Built ${Object.keys(descriptor.components).length} installed shadcn components (${hash.slice(0,12)})`)

    const {files: previewFiles, licenseInputs, pdfNotices} = await buildPreviews(previews, serverAssets)
    const files = ['berry-attachments.js', 'berry-drag-drop.js', 'berry-ui-browser.js', 'preview-licenses.txt', ...previewFiles]
    const notices = await licenseNotices(licenseInputs, import.meta.url, [...pdfNotices,
      ['Open CASCADE and occt-import-js', new URL('node_modules/occt-import-js/dist/', import.meta.url)]])
    await writeFile(new URL('preview-licenses.txt', serverAssets), notices)
    // Attachments import Media, which consumes the generated passive assets.
    // Build those first so a clean checkout and an incremental build agree.
    const attachments=await build({...reactBundle,write:true,entryPoints:['attachments.jsx'],outfile:fileURLToPath(new URL('berry-attachments.js',serverAssets)),format:'esm'})
    await writeFile(new URL('licenses.txt', destination), await licenseNotices([result.metafile.inputs, attachments.metafile.inputs], import.meta.url))
    await writeFile(new URL('assets.json', serverAssets), JSON.stringify(files) + '\n')
  }})
