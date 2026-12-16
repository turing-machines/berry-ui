import {context} from 'esbuild'
import {access, mkdtemp, rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join, resolve} from 'node:path'
import {tmpdir} from 'node:os'

const [kit, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: npm run ui:showcase -- [built-kit-directory]')
const temporary = kit ? undefined : await mkdtemp(join(tmpdir(), 'berry-ui-showcase-'))
const directory = kit ? resolve(kit) : join(temporary, 'kit')
let server
try {
  if (temporary) execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'ui:package', '--', directory], {stdio: 'inherit'})
  const servedir = join(directory, 'package/catalog')
  await access(join(servedir, 'gallery.js'))
  server = await context({})
  const {port} = await server.serve({servedir, host: '127.0.0.1'})
  console.log('Berry UI showcase   http://localhost:' + port + '/')
  await new Promise(done => {process.once('SIGINT', done); process.once('SIGTERM', done)})
} finally {
  await server?.dispose()
  if (temporary) await rm(temporary, {recursive: true, force: true})
}
