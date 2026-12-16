import {useState} from 'react'
import {AttachmentStrip, Card, CardHeader, MessageComposer} from '@berry/ui'
import {AttachmentGallery, FeedContent, FeedEntry, FileDialog, Media, MessageBubble, useFilePicker} from '@berry/ui/web'

export default function Chat() {
  const [text, setText] = useState(''), [messages, setMessages] = useState([])
  const [opened, open] = useState(null)
  const {parts, pick, remove, take, inputProps} = useFilePicker()
  function send() {
    const message = {text, files: take()}
    setMessages(items => [...items, message])
    setText('')
  }
  return <Card><CardHeader title="Team chat" />
    <div role="log">{messages.map(({text, files}, index) => <FeedEntry mine key={index}><FeedContent>
      {text && <MessageBubble mine text={text} />}
      {!!files.length && <AttachmentGallery parts={files} renderMedia={Media} onOpen={at => open(files[at])} />}
    </FeedContent></FeedEntry>)}</div>
    <input {...inputProps} />
    <MessageComposer draft={{text, parts}} edit={draft => setText(draft.text)} send={send} autoFocus={false} attach={pick}
      attachments={<AttachmentStrip parts={parts} onRemove={remove} onOpen={at => open(parts[at])} />} />
    {opened && <FileDialog part={opened} close={() => open(null)}>{source => <Media part={source} fit onOpen={open} />}</FileDialog>}
  </Card>
}
