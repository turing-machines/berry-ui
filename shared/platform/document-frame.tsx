import {useCallback, useEffect, useRef} from 'react'
import type {DocumentFrameProps} from './media-contracts.ts'
import {useUIAppearance} from '../ui-appearance.ts'
import {useStyle} from '../ui/style.tsx'
import {bindDocument, documentFrameTransport} from '../document.ts'

// Passive documents have an opaque origin and no runtime action bridge.
// Diagram and file renderers share source/channel validation and appearance.
export function DocumentFrame({title, html, channel, file, height = '100%', ready = true, scripts = true, onMessage, onError}: DocumentFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null), appearance = useUIAppearance(), {color, theme} = useStyle()
  const receive = useRef(onMessage)
  receive.current = onMessage
  const present = useCallback(() => frame.current?.contentWindow?.postMessage({protocol: 'berry.ui.context/1', appearance}, '*'), [appearance])
  useEffect(present, [present])
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const transport = documentFrameTransport(element)
    return bindDocument(element, channel, file, value => receive.current(value, reply => transport.send({...reply, channel})), transport)
  }, [channel, file])
  // Readiness can suppress input, but cannot grant it against the parent.
  // Explicit `auto` here made image thumbnails intercept their card's click.
  return <iframe ref={frame} title={title} data-document-channel={file ? channel : undefined} sandbox={scripts ? 'allow-scripts' : ''} referrerPolicy="no-referrer" srcDoc={html} onLoad={present} onError={onError}
    style={{display: 'block', border: 0, width: '100%', height, background: color.fill, colorScheme: theme,
      opacity: ready ? 1 : 0, pointerEvents: ready ? 'inherit' : 'none'}} />
}
