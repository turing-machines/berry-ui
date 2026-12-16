import {useCallback, useEffect, useRef} from 'react'
import {WebView} from 'react-native-webview'
import type {DocumentFrameProps} from './media-contracts.ts'
import {useUIAppearance} from '../ui-appearance.ts'
import {scriptValue} from '../html.ts'
import {encodeBase64} from '../../../utils/base64.ts'
import {DocumentView} from '../document.ts'

export function DocumentFrame({title, html, channel, file, height, ready = true, scripts = true, onMessage, onError}: DocumentFrameProps) {
  const frame = useRef<WebView>(null), appearance = useUIAppearance()
  const view = useRef<DocumentView | undefined>(undefined)
  useEffect(() => {
    const opened = file && new DocumentView(file, value => {
      const data = value.status === 'bytes' ? {channel, status: value.status, id: value.id,
        ...value.bytes ? {raw: encodeBase64(value.bytes)} : {error: value.error}} : {channel, ...value}
      frame.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message',{data:${scriptValue(data)},source:window}));true;`)
    })
    view.current = opened
    return () => {opened?.close(); view.current = undefined}
  }, [channel, file])
  const present = useCallback(() => frame.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message',{data:${scriptValue({protocol: 'berry.ui.context/1', appearance})},source:window}));true;`), [appearance])
  useEffect(present, [present])
  return <WebView key={channel} ref={frame} accessibilityLabel={title} originWhitelist={['*']} source={{html}} onLoadEnd={present}
    style={{...typeof height === 'number' ? {height} : {flex: 1}, opacity: ready ? 1 : 0}} javaScriptEnabled={scripts} domStorageEnabled={false}
    allowFileAccess={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never" setSupportMultipleWindows={false}
    onShouldStartLoadWithRequest={request => request.url === 'about:blank' || request.url === 'about:srcdoc'}
    onMessage={event => {try {
      const value = JSON.parse(event.nativeEvent.data)
      if (value?.channel === channel && !view.current?.receive(value)) {
        onMessage(value, reply => frame.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message',{data:${scriptValue({...reply, channel})},source:window}));true;`))
      }
    } catch { /* Messages outside this document's protocol have no authority. */ }}}
    onError={() => onError?.()} />
}
