import {useState} from 'react'
import {AttachmentStrip, Button, Card, CardHeader, Dialog, FileCard, ProgressIndicator, Text} from '@berry/ui'
import {Article, ArticleFigure, AttachmentGallery, FeedContent, FeedEntry, FileDialog, LinkDestinations, Media, MessageBubble, VisualFile} from '@berry/ui/web'
import Chat from './chat.jsx'

const logo = {url: './icon.png', filename: 'berry.png', mediaType: 'image/png'}
const notes = {raw: 'UmV2aWV3IGNvbXBsZXRlLg==', filename: 'review.txt', mediaType: 'text/plain'}
function ButtonDemo() {
  const [saved, save] = useState(false)
  return <Button label={saved ? 'Saved' : 'Save changes'} primary disabled={saved} onPress={() => save(true)} />
}
function DialogDemo() {
  const [opened, open] = useState(false)
  return <><Button label="Review changes" onPress={() => open(true)} />{opened && <Dialog title="Review changes" close={() => open(false)}>
    <Text>The review contains two files.</Text></Dialog>}</>
}
function Files({strip = false, card = false}) {
  const [opened, open] = useState(null), parts = [logo, notes]
  return <>{strip ? <AttachmentStrip parts={parts} onOpen={at => open(parts[at])} />
    : card ? <FileCard part={notes} onOpen={() => open(notes)} />
    : <AttachmentGallery parts={parts} renderMedia={Media} onOpen={at => open(parts[at])} />}
    {opened && <FileDialog part={opened} close={() => open(null)}>{source => <Media part={source} fit />}</FileDialog>}</>
}
function Conversation() {
  return <FeedEntry mine status="Delivered"><FeedContent><MessageBubble mine text="The review is ready." /></FeedContent></FeedEntry>
}
function LinkedMessage() {
  return <LinkDestinations.Provider value={href => ({title: href, address: href, open: () => location.assign(href)})}>
    <MessageBubble text={`Browse the [component library](${new URL('#library', location.href).href}).`} mine={false} /></LinkDestinations.Provider>
}
export const reactStories = {
  ArticleFigure: () => <ArticleFigure part={{filename: 'measurements.plotly', mediaType: 'application/vnd.plotly.v1+json',
    raw: btoa(JSON.stringify({data: [{type: 'scatter', x: [10, 20, 30], y: [3, 8, 14]}],
      layout: {xaxis: {title: {text: 'Time (s)'}}, yaxis: {title: {text: 'Displacement (mm)'}}}}))}} />,
  Article: () => <Article text={"## Measurement\n\nThe area is $A=\\pi r^2$.[^1]\n\n[^1]: Measurement notes."} />,
  Button: ButtonDemo, Card: () => <Card><CardHeader title="Release review" /><Text>Ready for feedback</Text></Card>,
  CardHeader: () => <CardHeader title="Weekly report" />, Dialog: DialogDemo, Text: () => <Text>Findings from this review</Text>,
  StyleProvider: () => <Card><Text>The style and appearance controls apply to this card.</Text></Card>,
  MessageComposer: Chat, ProgressIndicator: () => <ProgressIndicator label="Files reviewed" value={0.68} />,
  AttachmentStrip: () => <Files strip />, FileCard: () => <Files card />, FileDialog: () => <Files card />,
  AttachmentGallery: Files, Media: () => <Media part={notes} fit />, VisualFile: () => <VisualFile part={logo} kind="image" fit thumbnail />,
  MessageBubble: Conversation, FeedContent: Conversation, FeedEntry: Conversation, LinkDestinations: LinkedMessage,
}
