import {catalog as installedCatalog,type JsonRenderCatalog} from './catalog.ts'
import {scriptValue} from '../../shared/html.ts'

// A sandboxed preview has no bridge, no storage, no network and no executable
// model content. It receives only catalog-validated snapshots from its parent.
export function jsonRenderPreviewFiles(catalog:JsonRenderCatalog=installedCatalog) {
  const {client,style}=catalog.readBytes()
  const html='<!doctype html><html data-preview="true"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><body inert><main id="ui-root"></main><script src="api/client.js"></script><script src="client.js"></script></body></html>'
  return {index:'/index.html',files:[{path:'/index.html',mimeType:'text/html',bytes:Buffer.from(html)},
    {path:'/client.js',mimeType:'text/javascript',bytes:client},
    {path:'/style.css',mimeType:'text/css',bytes:style}]}
}

export function jsonRenderFiles(bytes:Uint8Array,catalog:JsonRenderCatalog=installedCatalog) {
  const {spec,actions}=catalog.readDocument(bytes)
  const {client,style}=catalog.readBytes()
  const json=scriptValue(spec)
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agent interface</title><link rel="stylesheet" href="style.css"><main id="ui-root" inert></main><footer><button id="ui-save-draft">Save draft</button><button id="ui-load-draft">Load draft</button><button id="ui-recover" hidden>Recover pending action</button><p id="ui-status" role="status"></p></footer><script id="ui-spec" type="application/json">${json}</script><script src="api/client.js"></script><script src="client.js"></script></html>`
  // A retained catalog declares whether its executable client consumes updates.
  // Only the known data slot is excluded from executable-document identity.
  return {index:'/index.html',initial:spec,...(catalog.descriptor.updates?{runtime:html.replace(json,'null')}:{}),actions,files:[{path:'/index.html',mimeType:'text/html',bytes:Buffer.from(html)},
    {path:'/client.js',mimeType:'text/javascript',bytes:client},
    {path:'/style.css',mimeType:'text/css',bytes:style}]}
}
