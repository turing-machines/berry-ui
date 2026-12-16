import {useState, type ReactNode} from 'react'
import {Pressable, ScrollView, View, type Text as NativeText} from 'react-native'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'
import {DisclosureToggle} from './disclosure.tsx'
import {Controls} from './control-density.tsx'
import {useContainerLayout} from '../platform/layout'

/** Measure the full text at its displayed width; only overflowing previews offer expansion. */
export function ExpandableText({text, testID, leading, expandedLines, expandOnPress = false, onPress, actionLabel, disabled = false, actions}: {
  text: string; testID?: string; leading?: ReactNode; expandedLines?: number; expandOnPress?: boolean
  onPress?: (() => void) | undefined; actionLabel?: string | undefined; disabled?: boolean; actions?: ReactNode
}) {
  const {color, scaled, type, components} = useStyle(), [open, setOpen] = useState(false)
  const [{height}, layout] = useContainerLayout<NativeText>(), lines = Math.round(height / type.bodyMedium.lineHeight)
  const line = type.bodyMedium.lineHeight, clamped = 3, long = lines > clamped
  const toggle = () => setOpen(value => !value), ink = {color: color.secondary, ...type.bodyMedium} as const
  const shown = <Text testID={testID} numberOfLines={open ? undefined : clamped} style={ink}>{text}</Text>
  const body = <View style={{flexDirection: 'row', alignItems: 'flex-end', gap: scaled(6)}}>
    {leading}
    <View style={{flexShrink: 1, minWidth: 0, overflow: 'hidden'}}>
      {open && expandedLines ? <ScrollView style={{maxHeight: expandedLines * line}}>{shown}</ScrollView> : shown}
      <Text {...layout} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{...ink, position: 'absolute', top: 0, left: 0, right: 0, opacity: 0, pointerEvents: 'none', userSelect: 'none'}}>{text}</Text>
    </View>
  </View>
  return <View style={{minWidth: 0}}>
    {onPress || expandOnPress && long ? <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={actionLabel}
      focusable={!!onPress} disabled={disabled} onPress={onPress ?? toggle} style={{minHeight: components.control.toolbar, justifyContent: 'center'}}>{body}</Pressable> : body}
    {(long || actions) && <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
      columnGap: scaled(12), marginLeft: leading ? scaled(20) : 0, marginTop: scaled(4)}}>
      {long && <Controls density="toolbar"><DisclosureToggle label={open ? 'Show less' : 'Show more'} expanded={open} onPress={toggle} /></Controls>}
      {actions}
    </View>}
  </View>
}
