import {View} from 'react-native'
import {ExpandableText} from '../ui/expandable-text.tsx'
import {useStyle} from '../ui/style.tsx'
import {Controls} from '../ui/control-density.tsx'
import {Icon} from '../ui/icon.tsx'
import {CloseButton} from '../ui/close-button.tsx'

// How far the reply, or the composer writing it, overlaps the bubble it answers.
const overlap = 10
// A quote shows a few lines until it is opened. Opened in the composer, it
// scrolls within a few more, so the field writing the reply stays in view.
const drafted = 8

/** A quote a message answers, as messengers show it: the quoted text, muted,
 * in its own smaller bubble that the reply overlaps from below, with an arrow
 * beside its last shown line that leads down into the reply. A quote longer
 * than a few lines opens to its full text and closes again; while drafted, it
 * can be removed. The feed and the composer show this one bubble. */
export function QuoteBubble({text: quoted, remove, align = 'flex-end'}: {text: string; remove?: (() => void) | undefined; align?: 'flex-start' | 'flex-end'}) {
  const {color, scaled, radius, type, components} = useStyle()
  return <View style={{alignSelf: align, maxWidth: '75%', marginBottom: -scaled(overlap)}}>
    <View testID="quote-bubble" style={{paddingHorizontal: scaled(12), paddingTop: scaled(7), paddingBottom: scaled(7 + overlap),
      paddingRight: remove ? components.control.touch + scaled(4) : scaled(12), minHeight: remove ? components.control.touch + scaled(4) : undefined,
      borderRadius: radius(16), backgroundColor: color.border}}>
      <ExpandableText text={quoted.trim()} testID="reply-quote" expandOnPress={!remove} {...remove ? {expandedLines: drafted} : {}}
        leading={<View testID="reply-arrow" style={{paddingBottom: (type.bodyMedium.lineHeight - 14) / 2}}><Icon name="reply" size={14} color={color.secondary} /></View>} />
    </View>
    {remove && <View style={{position: 'absolute', top: scaled(2), right: scaled(2)}}>
      <Controls density="toolbar"><CloseButton label="Remove quote" onPress={remove} /></Controls>
    </View>}
  </View>
}
