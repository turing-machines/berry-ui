import {diagramScript} from './generated/diagram-assets.ts'
import {modelScript} from './generated/model-assets.ts'
import {plotScript} from './generated/plot-assets.ts'
import type {DocumentScript} from './document.ts'

export const articleAssets = {diagram: diagramScript, model: modelScript, plot: plotScript}
export type ArticleAsset = keyof typeof articleAssets

// Portable articles ship the installed preview bytes compressed and load each kind on demand.
export function compressedArticleAssets(base: string) {
  const scripts = new Map<ArticleAsset, Promise<DocumentScript>>()
  return (kind: ArticleAsset) => {
    let script = scripts.get(kind)
    if (!script) {
      script = fetch(new URL(kind + '.js', base), {signal: AbortSignal.timeout(30000)}).then(async response => {
        if (!response.ok) throw new Error('Asset unavailable: ' + response.status)
        return {code: await response.text()}
      })
        .catch(error => {scripts.delete(kind); throw error})
      scripts.set(kind, script)
    }
    return script
  }
}
