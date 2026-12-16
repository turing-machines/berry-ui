import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import type {LoadedMedia, MediaDisplayProps, MediaSource} from './media-contracts.ts'
import {useStyle} from '../ui/style.tsx'
import {useScreenActive} from '../ui/screen-activity.ts'
import {imageView} from '../image-view.ts'
import {previewBytes} from '../media.ts'
import {usePresentationReady} from '../ui/presentation.tsx'
export {fetchMedia as mediaBytes} from '../media.ts'

// Shared Media selects the representation. Platform adapters supply players;
// they must not classify files or load a second text preview.
export function MediaDisplay({kind, uri, filename, thumbnail, fit, contentFit = 'contain', autoPlay = false, onAspect, viewState}: MediaDisplayProps) {
  const {color, scaled} = useStyle()
  const active = useScreenActive(), player = useRef<HTMLMediaElement | null>(null)
  const [failed, setFailed] = useState<string>()
  const [loaded, setLoaded] = useState<string>()
  const ready = loaded === uri || failed === uri
  usePresentationReady(ready)
  useEffect(() => {
    if (ready) return
    const timer = setTimeout(() => setFailed(uri), 30000)
    return () => clearTimeout(timer)
  }, [uri, ready])
  useEffect(() => {if (!active) player.current?.pause()}, [active])
  useEffect(() => {
    const media = player.current, scope = media?.closest('[data-modal-content]')
    if (!active || !autoPlay || !media || !scope) return
    const key = (event: Event) => {
      const keyboard = event as KeyboardEvent
      if (keyboard.code !== 'Space' || keyboard.altKey || keyboard.ctrlKey || keyboard.metaKey || keyboard.defaultPrevented
        || !(keyboard.target instanceof HTMLElement) || keyboard.target.closest('button,[role=button],input,textarea,select,a,video,audio,[contenteditable=true]')) return
      keyboard.preventDefault()
      if (media.paused) void media.play().catch(() => {})
      else media.pause()
    }
    scope.addEventListener('keydown', key)
    return () => scope.removeEventListener('keydown', key)
  }, [active, autoPlay, uri])
  if (failed === uri) return <p role="alert" style={{color: color.danger}}>The {kind} could not be decoded or loaded. Download the original file to open it in another application.</p>
  const dimensions = {width: '100%', height: fit ? 'auto' : '100%', maxWidth: '100%', maxHeight: fit ? 280 : '100%'}
  if (kind === 'image') return !thumbnail && !fit ? <ImageView uri={uri} filename={filename} onAspect={onAspect} viewState={viewState} onLoad={() => setLoaded(uri)} onError={() => setFailed(uri)} />
    : <img alt={filename ?? 'Image'} src={uri} onError={() => setFailed(uri)} onLoad={event => {setLoaded(uri); const image = event.currentTarget; if (image.naturalHeight) onAspect?.(image.naturalWidth / image.naturalHeight)}} style={{...dimensions, objectFit: contentFit}} />
  if (kind === 'video') return <video ref={node => {player.current = node}} aria-label={filename ?? 'Video'} src={uri} onLoadedMetadata={event => {
    setLoaded(uri)
    const video = event.currentTarget
    if (video.videoHeight) onAspect?.(video.videoWidth / video.videoHeight)
  }} onError={() => setFailed(uri)} controls={!thumbnail} muted={thumbnail} autoPlay={autoPlay && active && !thumbnail && !fit} playsInline preload="metadata" style={{...dimensions, objectFit: contentFit}} />
  if (kind === 'audio') return <audio ref={node => {player.current = node}} aria-label={filename ?? 'Audio'} src={uri} onLoadedMetadata={() => setLoaded(uri)} onError={() => setFailed(uri)} autoPlay={autoPlay && active && !fit} controls preload="metadata" style={{width: '100%', maxWidth: scaled(600)}} />
  return null
}

function ImageView({uri, filename, onAspect, onLoad, onError, viewState}: Pick<MediaDisplayProps, 'uri' | 'filename' | 'onAspect' | 'viewState'> & {onLoad(): void; onError(): void}) {
  const root = useRef<HTMLDivElement>(null), controls = useRef<HTMLDivElement>(null), callbacks = useRef({onAspect, onLoad, onError})
  callbacks.current = {onAspect, onLoad, onError}
  // Capture scroll before React detaches the old DOM; detached elements report
  // zero offsets. Replacing file bytes must not turn that into a new position.
  useLayoutEffect(() => {
    const image = document.createElement('img')
    image.alt = filename ?? 'Image'
    image.onload = () => {callbacks.current.onLoad(); if (image.naturalHeight) callbacks.current.onAspect?.(image.naturalWidth / image.naturalHeight)}
    image.onerror = () => callbacks.current.onError()
    const state = viewState?.open(), viewport = imageView(root.current!, image, controls.current!, state?.value)
    image.src = uri
    return () => {
      if (image.naturalWidth) state?.remember(viewport.state())
      state?.close(); image.onload = null; image.onerror = null; viewport.close()
    }
  }, [uri, filename, viewState])
  return <div style={{display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, color: 'inherit'}}>
    <div ref={root} style={{flex: 1, minHeight: 0}} /><div ref={controls} />
  </div>
}

// A browser byte resource avoids data URL header escaping. Preview and
// download share this lifetime and release their URL.
export async function loadMedia(part: MediaSource['part'], signal: AbortSignal): Promise<LoadedMedia> {
  if ('url' in part) return {part, release: () => {}}
  const chunks: Blob[] = []
  for await (const bytes of previewBytes(part, signal)) chunks.push(new Blob([bytes as Uint8Array<ArrayBuffer>]))
  signal.throwIfAborted()
  const url = URL.createObjectURL(new Blob(chunks, {type: part.mediaType}))
  return {part: {url, mediaType: part.mediaType, ...part.filename === undefined ? {} : {filename: part.filename}}, release: () => URL.revokeObjectURL(url)}
}
