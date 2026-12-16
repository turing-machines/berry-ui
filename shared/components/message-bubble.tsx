import {View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {useStyle} from '../ui/style.tsx'
import {Prose} from '../platform/prose'

export function MessageBubble({text, mine, provisional = false, diagrams = true}: {text: string; mine: boolean; provisional?: boolean; diagrams?: boolean}) {
  const {color, radius, scaled, type} = useStyle()
  return !!text && <View testID="message-bubble" style={{ maxWidth: mine ? '80%' : '100%', opacity: mine && provisional ? 0.72 : 1, borderRadius: radius(18), ...(mine ? { borderBottomRightRadius: radius(5) } : { borderBottomLeftRadius: radius(5) }),
      paddingHorizontal: scaled(14), paddingVertical: scaled(9), backgroundColor: mine ? color.bubbleOut : color.bubbleIn, zIndex: 1 }}>
      {mine ? <Text selectable style={{ ...type.bodyLarge, color: color.bubbleOutInk }}>{text}</Text> : <Prose text={text} diagrams={diagrams} />}
    </View>
}
