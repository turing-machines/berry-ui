import type {ComponentType} from 'react'
import {Pressable, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import {useStyle} from '../ui/style.tsx'
import {useEdge} from './feed-entry.tsx'
import {Preview} from '../platform/preview'
import {useRememberedSize} from '../remembered-size.ts'
import {attachmentInfo} from '../attachment.ts'
import {FileCard} from './attachment-strip.tsx'
import type {MediaPart} from '../../../adapters/content/parts.ts'

export type AttachmentMediaProps = {part: MediaPart; thumbnail?: boolean; fit?: boolean; onAspect?: (aspect: number) => void}
const pictureKey = (part: MediaPart) => 'file' in part ? part.file.$ref : 'url' in part ? part.url
  : `${part.mediaType}:${part.raw.length}:${part.raw.slice(0, 64)}${part.raw.slice(-64)}`

function PreviewFile({part, onOpen, renderMedia: AttachmentMedia}: {part: MediaPart; onOpen(): void; renderMedia: ComponentType<AttachmentMediaProps>}) {
  const {name} = attachmentInfo(part)
  return <Preview target={{title: name, address: 'file' in part ? part.file.$ref : 'url' in part ? part.url : name, open: onOpen, preview: () => <AttachmentMedia part={part} fit />}}>
    <FileCard part={part} onOpen={onOpen} />
  </Preview>
}
export function AttachmentGallery({ parts, onOpen, renderMedia: AttachmentMedia }: { parts: readonly MediaPart[]; onOpen(index: number): void; renderMedia: ComponentType<AttachmentMediaProps> }) {
  const { color, scaled, radius, type} = useStyle(), edge = useEdge()
  const items = parts.map((part, index) => ({part, index, info: attachmentInfo(part)}))
  const pictures = items.filter(({info}) => info.visual)
  // A single picture uses its decoded shape within the feed's bounds. Before
  // decoding, reserve the last measured shape or a placeholder. The existing
  // feed measurement owner preserves the reading position when it resolves.
  const shape = 'aspect:' + (pictures[0] ? pictureKey(pictures[0].part) : '')
  const [aspect, setAspect] = useRememberedSize(shape, 4 / 3)
  // Rows of equal cells sharing the gallery's width, each of its own shape, as
  // aspect-ratio. A lone picture stays between 120 and 420 tall at full width;
  // three show one wide picture over two; more fill rows of two or three.
  const columns = pictures.length <= 4 ? 2 : 3
  const rows = pictures.length === 3 ? [pictures.slice(0, 1), pictures.slice(1)]
    : Array.from({length: Math.ceil(pictures.length / columns)}, (_, row) => pictures.slice(row * columns, row * columns + columns))
  const ratio = (row: readonly unknown[]) => pictures.length === 1 ? Math.min(3, Math.max(360 / 420, aspect)) : row.length === 1 ? 16 / 9 : 1
  return <View testID="attachment-gallery" style={{ gap: scaled(6), maxWidth: '100%', alignItems: edge }}>
    {!!pictures.length && <View style={{ gap: scaled(3), borderRadius: radius(14), overflow: 'hidden', width: scaled(360), maxWidth: '100%' }}>
      {rows.map((row, at) => <View key={at} style={{ flexDirection: 'row', gap: scaled(3) }}>
        {row.map(({ part, index, info }) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Open ${info.name}`} onPress={() => onOpen(index)}
          style={{ flex: 1, aspectRatio: ratio(row), backgroundColor: color.fill, overflow: 'hidden' }}>
          <AttachmentMedia thumbnail part={part} {...(pictures.length === 1 ? {onAspect: setAspect} : {})} />
          {info.kind === 'video' && <View pointerEvents="none" style={{ position: 'absolute', inset: 0, justifyContent: 'center', alignItems: 'center' }}><Icon name="play-video" size={38} color="white" /></View>}
        </Pressable>)}
        {/* A short last row keeps its cells the size of the rows above. */}
        {pictures.length > 3 && Array.from({length: columns - row.length}, (_, gap) => <View key={'gap' + gap} style={{ flex: 1 }} />)}
      </View>)}
    </View>}
    {items.map(({part, index, info}) => info.kind === 'audio'
      && <View key={index} style={{ padding: scaled(8), backgroundColor: color.fill, borderRadius: radius(14) }}><AttachmentMedia part={part} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${info.name}`} onPress={() => onOpen(index)}>
          <Text numberOfLines={1} style={{ ...type.labelSmall, color: color.muted }}>{info.name}</Text>
        </Pressable></View>)}
    {items.some(({info}) => !info.visual && info.kind !== 'audio') && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scaled(8), justifyContent: edge }}>
      {items.map(({part, index, info}) => !info.visual && info.kind !== 'audio' && <PreviewFile renderMedia={AttachmentMedia} key={index} part={part} onOpen={() => onOpen(index)} />)}
    </View>}
  </View>
}
