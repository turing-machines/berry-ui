import {useMemo} from 'react'
import {DocumentViewState, type DocumentScript} from '../document.ts'
import type {ArticleAsset} from '../article-assets.ts'
import {FileDocument} from './file-document.tsx'
import type {MediaSource} from '../platform/media-contracts.ts'
import {mediaFormat} from '../../../utils/file-format.ts'
import {usePreviewVisible} from '../platform/use-preview-visible.ts'

export function ArticleFigure({part, loadAsset}: {part: MediaSource['part'];
  loadAsset?: ((name: ArticleAsset) => Promise<DocumentScript>) | undefined}) {
  const kind = mediaFormat(part.mediaType, part.filename).preview
  const state = useMemo(() => new DocumentViewState(), [part])
  const load = useMemo(() => loadAsset && (kind === 'model' || kind === 'plot') ? () => loadAsset(kind) : undefined, [kind, loadAsset])
  const {ref, visible} = usePreviewVisible<HTMLElement>()
  if (kind !== 'model' && kind !== 'plot') return null
  return <figure ref={ref} style={{marginInline: 0, minHeight: 400}} aria-label={part.filename}>
    {kind === 'model' && <figcaption>{part.filename}</figcaption>}
    {visible && <FileDocument part={part} kind={kind} fit viewState={state} loadScript={load} />}
  </figure>
}
