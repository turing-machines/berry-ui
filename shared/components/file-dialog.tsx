import {useEffect, useState, type ReactNode} from 'react'
import {loadMedia} from '../platform/media'
import type {LoadedMedia, MediaSource} from '../platform/media-contracts.ts'
import {attachmentInfo} from '../attachment.ts'
import {Button} from '../ui/button.tsx'
import {Dialog} from '../ui/dialog.tsx'
import {Text} from '../ui/text.tsx'

// The caller resolves file authority. The dialog holds one readable original
// for preview and download, and releases it when that file closes.
export function FileDialog({part, close, children}: {part: MediaSource['part']; close(): void
  children(source: LoadedMedia['part']): ReactNode}) {
  const {name} = attachmentInfo(part)
  const [loaded, setLoaded] = useState<{part: typeof part; source: LoadedMedia['part']} | {part: typeof part; error: string}>()
  useEffect(() => {
    const controller = new AbortController()
    let resource: LoadedMedia | undefined
    void loadMedia(part, AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])).then(value => {
      if (controller.signal.aborted) {value.release(); return}
      resource = value
      setLoaded({part, source: value.part})
    }).catch(error => {if (!controller.signal.aborted) setLoaded({part, error: String(error.message ?? error)})})
    return () => {controller.abort(); resource?.release()}
  }, [part])
  const current = loaded?.part === part ? loaded : undefined
  const source = current && 'source' in current ? current.source : undefined
  function download() {
    if (!source) return
    const link = document.createElement('a')
    link.href = source.url
    link.download = name
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.click()
  }
  return <Dialog title={name} close={close} footer={<Button label="Download original" disabled={!source} onPress={download} />}>
    {source ? children(source) : current && 'error' in current ? <Text accessibilityRole="alert">{current.error}</Text> : <Text>Opening file…</Text>}
  </Dialog>
}
