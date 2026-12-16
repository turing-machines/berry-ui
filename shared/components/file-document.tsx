import {useEffect, useId, useMemo, useRef, useState} from 'react'
import {View} from 'react-native'
import {DocumentFrame} from '../platform/document-frame'
import {documentRuntime} from '../platform/document-runtime'
import {mediaBytes} from '../platform/media'
import type {MediaSource, DocumentFile} from '../platform/media-contracts.ts'
import type {MediaPart} from '../../../adapters/content/parts.ts'
import {documentFile} from '../media.ts'
import {fileDocument, type DocumentKind} from '../file-document.ts'
import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {Text} from '../ui/text.tsx'
import {Details} from '../ui/collection.tsx'
import {noticeText} from '../../../adapters/http/problem.ts'
import {readUIReference} from '../ui-reference.ts'
import {usePresentationReady} from '../ui/presentation.tsx'
import type {DocumentScript, DocumentViewState} from '../document.ts'

export function FileDocument({part, kind, fit, thumbnail = false, onAspect, onOpen, viewState, loadScript}: {part: MediaSource['part']; kind: DocumentKind; fit: boolean; viewState: DocumentViewState;
  loadScript?: (() => Promise<DocumentScript>) | undefined;
  thumbnail?: boolean; onAspect?: ((aspect: number) => void) | undefined; onOpen?: ((part: MediaPart) => void) | undefined}) {
  const filename = part.filename, mediaType = part.mediaType
  const openFiles = !!onOpen
  const identity = useMemo(() => ({part, kind, thumbnail, openFiles}), [part, kind, thumbnail, openFiles])
  const id = useId(), generation = useRef(0), timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const opening = useRef<() => void>(() => {})
  const [loaded, setLoaded] = useState<{identity: typeof identity; channel: string; html: string; file: DocumentFile; ready: boolean;
    state: ReturnType<DocumentViewState['open']>} | {identity: typeof identity; error: string}>()
  usePresentationReady(loaded?.identity === identity && ('error' in loaded || loaded.ready))
  useEffect(() => {
    const controller = new AbortController(), channel = id + ':' + ++generation.current, state = viewState.open()
    opening.current = () => {
      clearTimeout(timeout.current)
      timeout.current = setTimeout(() => {controller.abort(); setLoaded({identity, error: 'The document took too long to open. Download the original to open it in another application.'})}, 30000)
    }
    opening.current()
    void (async () => {
      const [file, script] = await Promise.all([documentFile(part, controller.signal, mediaBytes), loadScript ? loadScript() : documentRuntime(kind)])
      controller.signal.throwIfAborted()
      return {file, state, html: fileDocument({channel, kind, bytes: file.size, mediaType, thumbnail, openFiles, viewState: state.value, ...filename === undefined ? {} : {filename}}, script)}
    })().then(value => {
      if (!controller.signal.aborted) setLoaded({identity, channel, ...value, ready: false})
    }, error => {if (!controller.signal.aborted) {clearTimeout(timeout.current); setLoaded({identity, error: noticeText(error)})}})
    // Closing or changing a file destroys its frame and workers. A late
    // message cannot complete another document's opening state.
    return () => {state.close(); controller.abort(); clearTimeout(timeout.current)}
  }, [identity, id, viewState, loadScript])
  if (!loaded || loaded.identity !== identity) return <ProgressIndicator label="Opening document" fill />
  if ('error' in loaded) return <View accessibilityRole="alert"><Text>The preview could not be opened.</Text>
    {!thumbnail && <Details><Text selectable>{loaded.error}</Text></Details>}</View>
  // Embedded thumbnails must leave opening the file to their owning card.
  return <View pointerEvents={thumbnail ? 'none' : 'auto'} style={{width: '100%', minHeight: 0, flexShrink: 1, ...thumbnail ? {height: '100%'} : fit ? {height: 400} : {flex: 1}}}>
    {!loaded.ready && <ProgressIndicator label="Opening document" />}
    <DocumentFrame title={filename ?? 'Document preview'} html={loaded.html} channel={loaded.channel} file={loaded.file} onMessage={value => {
      if (value.status === 'view-state') {
        // A replacement must restore/layout before it can describe a position.
        // Loading-time events must not erase the last usable checkpoint.
        if (!loaded.ready) return
        try {loaded.state.remember(value.state)} catch {setLoaded({identity, error: 'The file renderer returned invalid view state.'})}
        return
      }
      // Waiting for a password is user input. Each submitted password resumes
      // bounded parsing; it must not disable the opening deadline permanently.
      if (value.status === 'opening') opening.current()
      if (value.status === 'ready' && typeof value.width === 'number' && Number.isFinite(value.width) && value.width > 0
        && typeof value.height === 'number' && Number.isFinite(value.height) && value.height > 0) onAspect?.(value.width / value.height)
      if (value.status === 'ready' || value.status === 'error' || value.status === 'password' || value.status === 'file') {
        clearTimeout(timeout.current)
        setLoaded(current => current?.identity === identity && 'html' in current ? {...current, ready: true} : current)
      }
      if (value.status === 'file' && onOpen) {
        // A passive decoder can return derived bytes, never a new URL or a
        // retained resource reference. Opening still belongs to the host viewer.
        try {
          const reference = readUIReference({kind: 'file', part: value.part})
          if (reference.kind !== 'file' || !('raw' in reference.part)) throw new Error('A passive decoder must return inline bytes')
          onOpen(reference.part)
        } catch {setLoaded({identity, error: 'The file renderer returned invalid content.'})}
      }
    }} onError={() => {clearTimeout(timeout.current); setLoaded({identity, error: 'The document renderer could not be loaded.'})}} />
  </View>
}
