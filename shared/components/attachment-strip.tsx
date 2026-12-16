import {memo, type ReactNode} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {isMediaPart, type MediaPart, type Part} from '../../../adapters/content/parts.ts'
import {attachmentInfo, type AttachmentMetadata, type PendingAttachment} from '../attachment.ts'
import {useStyle} from '../ui/style.tsx'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import type {MediaDisplayProps} from '../platform/media-contracts.ts'
import {VisualFile} from './visual-file.tsx'
import {CloseButton} from '../ui/close-button.tsx'
import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {Controls} from '../ui/control-density.tsx'
import {cardSurface} from '../ui/styles.ts'
import type {IconName} from '../ui/glyphs.ts'

export function FileIcon({part, compact = false}: {part: MediaPart | AttachmentMetadata; compact?: boolean}) {
  const info = attachmentInfo(part)
  return <AttachmentIcon icon={info.icon} label={info.type} compact={compact} />
}

export function AttachmentIcon({icon, label, compact = false}: {icon: IconName; label?: string; compact?: boolean}) {
  const {color, scaled, radius, font, type} = useStyle()
  return <View style={{width: scaled(compact ? 34 : 44), height: scaled(compact ? 38 : 50), borderRadius: radius(9),
    backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center', gap: scaled(2)}}>
    <Icon name={icon} size={compact ? 19 : 24} color={color.accent} />
    {!compact && label && <Text numberOfLines={1} style={{...type.labelSmall, fontWeight: font.weight.bold, color: color.accent, maxWidth: scaled(40)}}>{label}</Text>}
  </View>
}

type CardActions = {onOpen?: (() => void) | undefined; disabled?: boolean}
type Thumbnail = (part: MediaPart, contentFit: NonNullable<MediaDisplayProps['contentFit']>) => ReactNode

// Retained files and live destinations share one card. Their owners retain
// authority over opening and previewing; the card never copies their content.
export function AttachmentCard({name, details, icon, onOpen, disabled}: CardActions & {name: string; details?: string | undefined; icon: IconName}) {
  const look = useStyle(), {color, scaled, font, type, components} = look
  const content = <><AttachmentIcon icon={icon} compact /><View style={{flex: 1, minWidth: 0}}>
    <Text numberOfLines={1} ellipsizeMode="middle" style={{color: color.ink, ...type.bodyMedium, fontWeight: font.weight.semibold}}>{name}</Text>
    {details && details !== name && <Text numberOfLines={1} style={{color: color.secondary, ...type.labelSmall, marginTop: scaled(3)}}>{details}</Text>}</View></>
  return <View style={{...cardSurface(look, 'feed'), width: scaled(224), maxWidth: '100%', minHeight: scaled(56), flexDirection: 'row', alignItems: 'center',
    gap: scaled(10), paddingHorizontal: scaled(10), backgroundColor: color.panel}}>
    {onOpen ? <Pressable testID="file-attachment" accessibilityRole="button" accessibilityLabel={`Open ${name}`}
      disabled={disabled} onPress={onOpen} style={{flex: 1, minWidth: 0, minHeight: components.control.comfortable, flexDirection: 'row', alignItems: 'center', gap: scaled(10)}}>{content}</Pressable>
      : content}
  </View>
}

export function FileCard({part, ...actions}: CardActions & {part: MediaPart | AttachmentMetadata}) {
  const {name, details, icon} = attachmentInfo(part)
  return <AttachmentCard name={name} details={details} icon={icon} {...actions} />
}

function ComposerAttachment({part, remove, retry, open, thumbnail}: {part: MediaPart | PendingAttachment; remove?: (() => void) | undefined; retry?: (() => void) | undefined; open?: (() => void) | undefined; thumbnail?: Thumbnail | undefined}) {
  const {color, scaled, radius, type} = useStyle(), transfer = 'status' in part ? part : undefined
  const {name, kind, icon} = attachmentInfo(part)
  const failed = transfer?.status === 'failed'
  const status = transfer && (failed ? transfer.error || 'Could not attach file' : transfer.status === 'reading' ? 'Preparing…' : 'Uploading…')
  const activate = failed ? retry : transfer ? undefined : open
  const actionLabel = failed ? `Retry ${name}` : `Open ${name}`
  // Local bytes are directly displayable. A retained reference needs its
  // owner's reader before the strip can display its contents.
  let preview: ReactNode
  if (!('status' in part) && (kind === 'image' || kind === 'video')) {
    if (thumbnail) preview = thumbnail(part, 'cover')
    else if (!('file' in part)) preview = <VisualFile part={part} kind={kind} thumbnail fit={false} contentFit="cover" />
  }
  // Open/retry and remove are sibling hit targets. Only the tile participates
  // in strip layout, so controls cannot add a column or shrink the preview.
  return <View testID="composer-attachment" {...{dataSet: {attachmentStatus: transfer?.status ?? 'ready'}}}
    style={{width: scaled(104), aspectRatio: 1, flexShrink: 0, borderRadius: radius(12), backgroundColor: color.fill}}>
    <Pressable accessibilityRole={activate ? 'button' : undefined} accessibilityLabel={activate ? actionLabel : name}
      accessibilityHint={status} onPress={activate} disabled={!activate}
      style={{flex: 1, borderRadius: radius(12), overflow: 'hidden'}}>
      {preview ?? <View style={{flex: 1, justifyContent: 'flex-end', alignItems: 'flex-start', padding: scaled(8), gap: scaled(3)}}>
        {transfer && !failed ? <ProgressIndicator label={status!} size="small" />
          : <Icon name={failed ? 'refresh' : icon} size={23} color={failed ? color.danger : color.accent} />}
        <Text numberOfLines={transfer ? 1 : 2} ellipsizeMode="middle" style={{...type.labelMedium, color: color.ink}}>{name}</Text>
        {transfer && <Text numberOfLines={2} accessibilityLiveRegion="polite" accessibilityRole={failed ? 'alert' : undefined}
          style={{...type.labelSmall, color: failed ? color.danger : color.secondary}}>{failed && retry ? 'Retry · ' + status : status}</Text>}
      </View>}
    </Pressable>
    {remove && <View style={{position: 'absolute', right: scaled(4), top: scaled(4), borderRadius: radius(16), backgroundColor: color.surface}}>
      <Controls density="toolbar"><CloseButton label={`Remove ${name}`} onPress={remove} /></Controls>
    </View>}
  </View>
}

export const AttachmentStrip = memo(function AttachmentStrip({parts, pending = [], onRemove, onOpen, onCancel, onRetry, thumbnail}: {
  parts: readonly Part[]; pending?: readonly PendingAttachment[]; onRemove?: ((index: number) => void) | undefined; onOpen?: ((index: number) => void) | undefined
  onCancel?: ((id: number) => void) | undefined; onRetry?: ((id: number) => void) | undefined; thumbnail?: Thumbnail
}) {
  const {scaled} = useStyle()
  if (!parts.some(isMediaPart) && !pending.length) return null
  return <ScrollView testID="composer-attachments" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    style={{flexGrow: 0}} contentContainerStyle={{gap: scaled(8), padding: scaled(2)}}>
    {Array.from({length: parts.length + 1}, (_, index) => [
      ...pending.filter(part => part.index === index).map(part => <ComposerAttachment key={'pending-' + part.id} part={part} thumbnail={thumbnail} remove={onCancel && (() => onCancel(part.id))} retry={onRetry && (() => onRetry(part.id))} />),
      parts[index] && isMediaPart(parts[index]) && <ComposerAttachment key={index} part={parts[index]} thumbnail={thumbnail} remove={onRemove && (() => onRemove(index))} open={onOpen && (() => onOpen(index))} />,
    ])}
  </ScrollView>
})
