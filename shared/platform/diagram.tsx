import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import type {DocumentScript} from '../document.ts'
import {diagramDocument} from '../diagram.ts'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {DocumentFrame} from './document-frame'
import {useRememberedSize} from '../remembered-size.ts'
import {CopyButton} from '../ui/copy-button.tsx'
import {Button} from '../ui/button.tsx'
import {ActionRow} from '../ui/action-row.tsx'
import {Dialog} from '../ui/dialog.tsx'
import {diagramScript} from '../generated/diagram-assets.ts'
import {usePresentationReady} from '../ui/presentation.tsx'
import {usePreviewVisible} from './use-preview-visible.ts'

const installedScript = async (): Promise<DocumentScript> => ({url: new URL(diagramScript, window.document.baseURI).href})

function Preview({source, loadScript = installedScript, expanded = false, dismiss}: {source: string; loadScript?: (() => Promise<DocumentScript>) | undefined; expanded?: boolean; dismiss?: () => void}) {
  const {scaled} = useStyle(), timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const {ref: host, visible} = usePreviewVisible<HTMLDivElement>(expanded)
  const channel = useMemo(() => crypto.randomUUID(), [source])
  const [document, setDocument] = useState(''), [height, setHeight] = useRememberedSize('diagram:' + source, 280), [width, setWidth] = useState(640), [error, setError] = useState('')
  const [documentReady, setDocumentReady] = useState(false)
  usePresentationReady(documentReady || !!error)
  useEffect(() => {
    if (!visible) return
    setDocument(''); setError(''); setDocumentReady(false)
    timeout.current = setTimeout(() => {setDocument(''); setError('The diagram took too long to draw. Its source is available.')}, 15000)
    let active = true
    loadScript().then(script => {if (active) setDocument(diagramDocument(source, channel, script))})
      .catch(() => {if (active) {clearTimeout(timeout.current); setError('This diagram cannot be previewed. Its complete source is available.')}})
    return () => {active = false; clearTimeout(timeout.current)}
  }, [source, channel, visible, loadScript])
  if (error) return <p role="status" style={{padding: scaled(16)}}>{error}</p>
  return <div ref={host} style={{minHeight: scaled(160), position: 'relative', ...(expanded ? {} : {width, minWidth: '100%', maxWidth: '100%'})}}>
    {!!document && !documentReady && <p role="status" style={{position: 'absolute', margin: 0, padding: scaled(16)}}>Drawing diagram…</p>}
    {document ? <DocumentFrame title="Mermaid diagram" html={document} channel={channel} ready={documentReady}
      height={expanded ? 'min(65dvh, 720px)' : height} onMessage={value => {
        if (value.status === 'dismiss') {dismiss?.(); return}
        if (value.status !== 'ready' && value.status !== 'error') return
        setDocumentReady(true); clearTimeout(timeout.current)
        if (typeof value.height === 'number' && Number.isFinite(value.height)) setHeight(Math.max(160, Math.min(560, value.height)))
        if (typeof value.width === 'number' && Number.isFinite(value.width)) setWidth(Math.max(240, Math.min(4096, value.width)))
      }} /> : <p role="status" style={{padding: scaled(16)}}>Drawing diagram…</p>}
  </div>
}

export function Diagram({source, complete, loadScript}: {source: string; complete: boolean; loadScript?: (() => Promise<DocumentScript>) | undefined}) {
  const {color, radius, scaled, type, components, stroke} = useStyle(), [showSource, setShowSource] = useState(false), [expanded, setExpanded] = useState(false)
  const dismiss = useCallback(() => setExpanded(false), [])
  return <figure aria-label="Mermaid diagram" style={{margin: '12px 0', width: 'fit-content', maxWidth: '100%', border: `${stroke(1)}px solid ${color.border}`, borderRadius: radius(12), overflow: 'hidden', background: color.fill}}>
    <figcaption style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', padding: '0 6px 0 14px', gap: scaled(4), color: color.secondary, ...cssType(type.bodySmall)}}>
      <span style={{flex: 1}}>Diagram</span>
      <ActionRow density="toolbar">
        <Button label="Source" selected={showSource} onPress={() => setShowSource(!showSource)} />
        <CopyButton label="Copy diagram source" text={source} />
        {complete && <Button label="Expand" accessibilityLabel="Expand diagram" onPress={() => setExpanded(true)} />}
      </ActionRow>
    </figcaption>
    {showSource ? <pre tabIndex={0} aria-label="Mermaid source" style={{padding: scaled(14), margin: 0, overflowX: 'auto', ...cssType(components.code.text)}}><code>{source}</code></pre>
      : complete ? <Preview source={source} loadScript={loadScript} /> : <p role="status" style={{padding: scaled(16), margin: 0}}>The diagram will appear when the answer is complete.</p>}
    {expanded && <Dialog title="Diagram" wide close={dismiss}><Preview source={source} loadScript={loadScript} expanded dismiss={dismiss} /></Dialog>}
  </figure>
}
