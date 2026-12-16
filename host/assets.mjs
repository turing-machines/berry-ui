import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

// Exported bundles and assets carry their content hash in the file name. The
// renderer may keep those bytes and Chromium's compiled code across launches;
// the document naming them is always read again from the installation.
const immutable = /[.-][0-9a-f]{32,64}\.[a-z0-9]+$/
// Every diagram document loads the 5 MB diagram runtime. Once Chromium had
// cached it, the first read of that new cache file took 4-10 s on Windows, and
// all later cache operations of new frames waited behind it (NetLog,
// 2026-10-15). Loopback serves these bytes as fast; they are never stored.
const uncached = /[\\/]diagram-runtime-[0-9a-f]{64}\.js$/
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.txt': 'text/plain', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2' }

// This listener serves the packaged UI only. Runtime access remains authenticated
// by the separate runtime host, including its explicit client origin. A package
// ships the UI assets the runtime also serves once, in `shared` (its berry-ui/host/dist).
export async function serveAssets(directory, port = 17891, shared) {
  const root = resolve(directory)
  const server = createServer({ requestTimeout: 10000, headersTimeout: 5000 }, (request, response) => {
    void (async () => {
      if (!['GET', 'HEAD'].includes(request.method) || request.headers.host !== `127.0.0.1:${server.address().port}`) {
        response.writeHead(403).end(); return
      }
      const url = new URL(request.url, 'http://127.0.0.1')
      const pathname = decodeURIComponent(url.pathname)
      const file = resolve(root, `.${pathname === '/' || pathname === '/connect' || pathname.startsWith('/open/') ? '/index.html' : pathname}`)
      if (relative(root, file).startsWith('..') || pathname.includes('\\') || pathname.includes('\0')) {
        response.writeHead(403).end(); return
      }
      const bytes = await readFile(file).catch(error => {
        if (error.code !== 'ENOENT' || !shared || dirname(file) !== root) throw error
        return readFile(join(shared, basename(file)))
      })
      // Bundled file decoders use Blob workers, styles, WASM and embedded fonts. This
      // permits those resources without enabling JavaScript eval or file access.
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream',
        'content-length': bytes.length, 'x-content-type-options': 'nosniff', 'cache-control': immutable.test(file) && !uncached.test(file) ? 'public, max-age=31536000, immutable' : 'no-store', 'referrer-policy': 'strict-origin',
        'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; style-src 'self' 'unsafe-inline' blob:; img-src 'self' data: blob: https:; connect-src 'self' data: blob: berry-runtime: ws://127.0.0.1:* ws://localhost:* wss: http://127.0.0.1:* http://localhost:* http://*.localhost:* https:; media-src 'self' data: blob: https:; frame-src 'self' data: blob: http://127.0.0.1:* http://*.localhost:* https:; font-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" })
      response.end(request.method === 'HEAD' ? undefined : bytes)
    })().catch(() => { if (!response.headersSent) response.writeHead(404); response.end() })
  })
  server.maxConnections = 32
  await new Promise((done, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', done) })
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(done => { server.closeAllConnections(); server.close(done) }) }
}
