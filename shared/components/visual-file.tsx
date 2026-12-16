import {useEffect, useState} from 'react'
import type {MediaSource} from '../platform/media-contracts.ts'
import {MediaDisplay, loadMedia} from '../platform/media'
import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {usePresentationReady} from '../ui/presentation.tsx'
import {Text} from '../ui/text.tsx'
import {noticeText} from '../../../adapters/http/problem.ts'

// Playback and thumbnails release their temporary URL or native file when
// the selected original changes or the viewer closes.
export function VisualFile({part, ...props}: {part: MediaSource['part']} & Pick<Parameters<typeof MediaDisplay>[0], 'kind' | 'thumbnail' | 'fit' | 'contentFit' | 'autoPlay' | 'onAspect' | 'viewState'>) {
  const {mediaType, filename} = part
  const [loaded, setLoaded] = useState<{part: typeof part; url: string} | {part: typeof part; error: string}>()
  useEffect(() => {
    if ('url' in part) return
    const controller = new AbortController()
    let source: MediaSource | undefined
    void loadMedia(part, AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])).then(value => {
      if (controller.signal.aborted) {value.release(); return}
      source = value
      setLoaded({part, url: value.part.url})
    }).catch(error => {if (!controller.signal.aborted) setLoaded({part, error: noticeText(error)})})
    return () => {controller.abort(); source?.release()}
  }, [part])
  const current = loaded?.part === part ? loaded : undefined
  usePresentationReady('url' in part || !!current)
  if ('url' in part) return <MediaDisplay {...props} uri={part.url} mediaType={mediaType} filename={filename} />
  if (!current) return <ProgressIndicator label="Opening file" fill />
  if ('error' in current) return <Text accessibilityRole="alert">{current.error}</Text>
  return <MediaDisplay {...props} uri={current.url} mediaType={mediaType} filename={filename} />
}
