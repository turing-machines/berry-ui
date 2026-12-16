import React, {useEffect, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AttachmentStrip} from '../shared/components/attachment-strip.tsx'
import {DocumentAppearance} from './appearance.jsx'
import {Media} from '../shared/components/media.tsx'
import {ProgressIndicator} from '../shared/ui/progress-indicator.tsx'

// HTML documents mount the client's own attachment controls. The document owns
// its draft; its enclosing Surface owns file access and opening the viewer.
const roots = new WeakMap()
export function renderAttachments(element, props) {
  let root = roots.get(element)
  if (!root) {root = createRoot(element); roots.set(element, root)}
  root.render(<Attachments {...props} />)
}

function Attachments({parts, onRemove}) {
  const [error, setError] = useState('')
  return <DocumentAppearance>
    <AttachmentStrip parts={parts} onRemove={onRemove} thumbnail={thumbnail}
      onOpen={index => {void berryUI.openReference({kind: 'file', part: parts[index]}).then(() => setError(''), cause => setError(cause.message))}} />
    {error && <p role="alert">{error}</p>}
  </DocumentAppearance>
}
const thumbnail = (part, contentFit) => <Thumbnail key={JSON.stringify(part)} part={part} contentFit={contentFit} />
function Thumbnail({part, contentFit}) {
  const [source, setSource] = useState(), [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void berryUI.readAttachment(part).then(value => {
      if (active) setSource(value)
    }).catch(cause => {if (active) setError(cause.message)})
    return () => {active = false}
  }, [part])
  if (error) return <p role="alert">{error}</p>
  // The bridge owns access; Media owns format selection and temporary bytes.
  // Calling a platform display here bypassed the shared image decoders.
  return source ? <Media part={source} thumbnail contentFit={contentFit} /> : <ProgressIndicator label="Loading attachment" fill />
}
