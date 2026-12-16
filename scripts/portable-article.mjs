import {readFile, readdir, unlink, writeFile} from 'node:fs/promises'
import {basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {brotliCompressSync} from 'node:zlib'
import {build} from 'esbuild'
import {articleAssets} from '../shared/article-assets.ts'
import {licenseNotices} from './license-notices.mjs'

// Package the installed UI bytes for a mount without its own asset server.
// Serve precompressed representations so the browser decodes each requested module.
export async function writePortableArticle(web, options, licenseInputs) {
  const root = new URL('../../', import.meta.url)
  // Asset URLs are relative to the entry document, including on a loopback mount.
  const prefix = 'ui-', generated = prefix + '[name]-[hash]'
  const application = await build({...options, splitting: true, format: 'esm', outdir: fileURLToPath(web),
    loader: {...options.loader, '.png': 'file'}, chunkNames: generated, assetNames: generated})
  async function pack(name, bytes) {await writeFile(new URL(name + '.br', web), brotliCompressSync(bytes))}
  for (const [name, script] of Object.entries(articleAssets)) {
    await pack(name + '.js', await readFile(new URL(script, new URL('../host/dist/', import.meta.url))))
  }
  const previous = new Set((await readdir(web)).filter(name => name.startsWith(prefix)))
  for (const file of application.outputFiles) {
    const name = basename(file.path)
    if (name.endsWith('.js')) {
      await pack(name, file.contents)
      previous.delete(name + '.br')
    } else {
      await writeFile(new URL(name, web), file.contents)
      previous.delete(name)
    }
  }
  for (const stale of previous) await unlink(new URL(stale, web))
  const licenses = await Promise.all(['LICENSE', 'berry-ui/shared/assets/icons/LICENSE', 'berry-ui/shared/assets/icons/MATERIAL-LICENSE',
    'berry-ui/host/dist/preview-licenses.txt'].map(path => readFile(new URL(path, root), 'utf8')))
  licenses.push(await licenseNotices([application.metafile.inputs, ...licenseInputs], root))
  await pack('NOTICES.txt', licenses.join('\n\n').replace(/[ \t]+$/gm, '').trimEnd() + '\n')
}
