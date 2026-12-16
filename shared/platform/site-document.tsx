import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {connectMcpApp} from './mcp-app.ts'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {View} from 'react-native'
import {Text} from '../ui/text.tsx'
import type {SiteViewProps} from '../site.ts'
import {uiHeight} from '../document-context.ts'
import {useOpenedReferences,useUIAppearance, type UIAppearance} from '../ui-appearance.ts'
import {Button} from '../ui/button.tsx'
import {useStyle} from '../ui/style.tsx'
import {formats} from './site-support.ts'
import {formatUnavailable} from '../presentation.ts'
import {noticeText} from '../../../adapters/http/problem.ts'
import {Details} from '../ui/collection.tsx'
import {frameDropTarget} from '../drag-drop.ts'
import {usePresentationReady} from '../ui/presentation.tsx'
import {navigateSite} from '../site-navigation.ts'
import {bindDocument, documentFrameTransport} from '../document.ts'

export function useAppearanceRevision(appearance: UIAppearance, navigation: unknown) {
  // Activity changes input and background work, not the prepared pixels.
  // Only visual changes or a new document need another paint acknowledgement.
  // Tying this revision to tab selection briefly hid every retained editor.
  const {active: _active, ...visual} = appearance
  return useMemo(() => crypto.randomUUID(), [JSON.stringify(visual), navigation])
}

export function SiteFailure({error, retry}: {error: string; retry(): void}) {
  const {color, scaled, font, type} = useStyle()
  return <View accessibilityRole="alert" style={{padding: scaled(24), gap: scaled(12), maxWidth: scaled(640)}}>
    <Text style={{color: color.ink, ...type.titleLarge, fontWeight: font.weight.semibold}}>This interface could not open</Text>
    <Text style={{color: color.secondary, ...type.bodyMedium}}>Try opening it again in a moment.</Text>
    <Details><Text selectable style={{color: color.secondary, ...type.bodySmall}}>{error}</Text></Details>
    <View style={{alignSelf: 'flex-start'}}><Button label="Retry interface" icon="refresh" onPress={retry} /></View>
  </View>
}

export function SiteDocument({url, name, form, describes, themed, connect, bridge, format, initial, source, onResize, drag, inert=false, inline=false, retry, failures}: SiteViewProps & {retry: () => void}) {
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loaded, setLoaded] = useState(0)
  const [applied, setApplied] = useState('')
  const [rectangles, setRectangles] = useState<readonly {x: number; y: number; width: number; height: number}[]>()
  const {color, scaled} = useStyle()
  const unsupported = format === undefined ? undefined : formatUnavailable(format, formats)
  const appearance=useUIAppearance(inline, onResize ? 'inline' : 'fullscreen'),opened=useOpenedReferences()
  const revision = useAppearanceRevision(appearance, loaded)
  // Only owned renderers promise the appearance handshake. Authored HTML may
  // omit the optional SDK; waiting for it hides the entire retained conversation.
  const contextual = themed || format === 'json-render' || format === 'a2ui'
  const prepared = loaded > 0 && (!contextual || applied === revision)
  usePresentationReady(!!error || !!loadError || !!unsupported || prepared)
  // The frame name identifies this document to its inspection and event channels.
  const frame = useRef<HTMLIFrameElement>(null), container = useRef<View>(null), frameName = 'berry-site' + useId()
  const navigated = useRef<HTMLIFrameElement | null>(null)
  useEffect(() => {
    if (!frame.current || !loaded) return
    const transport = documentFrameTransport(frame.current, new URL(url).origin)
    const stop = describes ? bindDocument(frame.current, frameName, undefined, () => {}, transport) : undefined
    const disconnect = connect?.(frameName, transport)
    return () => {disconnect?.(); stop?.()}
  }, [url, loaded, describes, frameName, connect])
  useEffect(() => {
    // StrictMode may repeat effect setup. A form must navigate once per frame;
    // a new URL, grant or explicit retry creates a new SiteDocument above.
    if (!frame.current || navigated.current === frame.current) return
    navigated.current = frame.current
    navigateSite(frame.current, url, form)
  })
  const latest=useRef(appearance);latest.current=appearance
  const delivery=useRef({bridge,onResize,initial,source});delivery.current={bridge,onResize,initial,source}
  const hasBridge=bridge!==undefined
  const mcp=useRef<Awaited<ReturnType<typeof connectMcpApp>> | undefined>(undefined)
  const present=useCallback(()=>{
    if(format==='mcp-app'){mcp.current?.present(appearance);mcp.current?.update(initial)}
    else if (loaded) frame.current?.contentWindow?.postMessage({protocol:'berry.ui.context/1',revision,appearance,inert,opened,drag,
      ...describes || connect ? {channel: frameName} : {},
      ...(source ? {document:{source,initial:initial??null}} : {})},new URL(url).origin)
  },[url,appearance,format,inert,opened,drag,loaded,describes,connect,frameName,source?.surface,source?.revision,initial])
  useLayoutEffect(present,[present])
  useEffect(() => {
    if (!contextual) return
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== new URL(url).origin
        || event.data?.protocol !== 'berry.ui.ready/1' || event.data.revision !== revision) return
      if (typeof event.data.error === 'string') setLoadError(event.data.error)
      else setApplied(revision)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [contextual, revision, url])
  useEffect(() => {
    return failures?.(failure => {
      if (failure.url !== url) return
      setLoadError(`${failure.message} (${failure.code})`)
    })
  }, [url, failures])
  const resize = useCallback((height: number) => {
    if (Number.isFinite(height)) delivery.current.onResize?.(uiHeight(height))
  }, [])
  useEffect(() => {
    if (!onResize && !drag && format !== 'json-render') return
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== new URL(url).origin) return
      if (event.data?.protocol === 'berry.ui.resize/1' && Number.isFinite(event.data.height)) resize(event.data.height)
      const rectangles = event.data?.rectangles
      if (drag === 'window' && event.data?.protocol === 'berry.ui.controls/1' && Array.isArray(rectangles) && rectangles.length <= 128
        && rectangles.every(rect => rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) && rect.width >= 0 && rect.height >= 0))
        setRectangles(rectangles.map(({x, y, width, height}) => ({x, y, width, height})))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [url, onResize, resize, drag, format])
  useEffect(() => {
    setError('')
    if (!hasBridge || unsupported) return
    // One document owns one protocol handshake. Callback/observation refreshes
    // must not reconnect an already initialized App; dispatch still reads the
    // current authority-bearing handler. Data changes use the existing session.
    const send=async(command:unknown)=>{
      if(!delivery.current.bridge)throw Error('UI action storage is unavailable; nothing was sent')
      const {source}=delivery.current
      return delivery.current.bridge(format==='mcp-app' && source ? {operation:'revision',source,command}:command)
    }
    if (format === 'mcp-app') {
      let disposed = false, close: (() => Promise<void>) | undefined
      const target = frame.current?.contentWindow
      if (target) void connectMcpApp(target, url, send, delivery.current.initial, error => {if (!disposed) setError(error.message)}, resize,latest.current).then(value => {
        if (disposed) void value.close(); else {mcp.current=value;close=value.close;value.present(latest.current);value.update(delivery.current.initial)}
      }).catch(value => {if (!disposed) setError(noticeText(value))})
      return () => { disposed = true; mcp.current=undefined; void close?.() }
    }
    let pending = 0, releaseDrop: (() => void) | undefined
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== new URL(url).origin
        || event.data?.protocol !== 'berry.ui/1' || event.ports.length !== 1) return
      const port = event.ports[0]!
      if (event.data.command?.operation === 'drop_targets' && Object.keys(event.data.command).length === 1) {
        releaseDrop?.()
        releaseDrop = frameDropTarget(container.current as unknown as HTMLElement, frame.current!, port)
        return
      }
      if (pending >= 32) { port.postMessage({error: 'UI bridge is busy; delivery is unconfirmed'}); port.close(); return }
      pending++
      void send(event.data.command).then(result => port.postMessage({result}), error => port.postMessage({error: noticeText(error)}))
        .finally(() => { pending--; port.close() })
    }
    window.addEventListener('message', receive)
    return () => {window.removeEventListener('message', receive); releaseDrop?.()}
  }, [url, hasBridge, format, resize, unsupported])
  if (unsupported) return <Text accessibilityRole="alert" style={{color: color.secondary}}>{unsupported}</Text>
  // This iframe receives a scoped site URL, never the privileged API token.
  return <>{!!error && <View style={{padding: scaled(16)}}><Text accessibilityRole="alert" style={{color: color.danger}}>This interface could not connect. Reopen it to try again.</Text>
    <Details><Text selectable style={{color: color.secondary}}>{error}</Text></Details></View>}{!!loadError &&
    <SiteFailure error={loadError} retry={retry} />}<View ref={container} style={{flex: 1, minHeight: 0, display: loadError ? 'none' : 'flex'}}>
    {/* Hidden frames suspend animation callbacks in Chromium. Let the document
        paint and acknowledge appearance while keeping it transparent and inert. */}
    {!prepared && <View pointerEvents="none" style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0}}>
      <ProgressIndicator label={'Opening ' + name} size="large" fill />
    </View>}
    <iframe ref={frame} name={frameName} data-document-channel={describes ? frameName : undefined}
      data-appearance-pending={!prepared && !loadError} inert={inert || !prepared} title={name} allowFullScreen onLoad={() => {
      try {if (frame.current?.contentWindow?.location.href === 'about:blank') return} catch { /* A cross-origin page has loaded. */ }
      if (!loadError) setLoaded(value => value + 1)
    }} referrerPolicy={format === 'mcp-app' ? 'origin' : 'no-referrer'}
    sandbox={format === 'mcp-app' ? 'allow-scripts allow-same-origin' : 'allow-scripts allow-same-origin allow-forms allow-downloads' + (format === undefined ? ' allow-modals' : '')}
    style={{border: 0, display: 'block', flex: 1, width: '100%', height: '100%', background: 'transparent', opacity: prepared ? 1 : 0,
      ...drag === 'window' && !rectangles ? {WebkitAppRegion: 'no-drag'} as React.CSSProperties : {}}} />
    {/* Native drag regions belong to the top-level document. Project only the
        frame's control bounds here; its buttons still receive their own input. */}
    {drag === 'window' && rectangles && <div data-testid="site-drag-exclusions" aria-hidden="true" style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
      {rectangles.map((rect, index) => <div key={index} style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.width, height: rect.height,
        WebkitAppRegion: 'no-drag'} as React.CSSProperties} />)}
    </div>}
    </View></>
}
