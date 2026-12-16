import type {ReactNode} from 'react'
import {Pressable, Text, View} from 'react-native'
import type {ResolvedStyle} from './styles.ts'
import type {Status} from './status.ts'

type Look = Pick<ResolvedStyle, 'scaled' | 'radius' | 'stroke' | 'opacity' | 'font'>
  & {color: Pick<ResolvedStyle['color'], 'border' | 'fill' | 'panel' | 'ink' | 'secondary' | 'muted' | 'accent' | 'danger'>}
  & {components: Pick<ResolvedStyle['components'], 'referenceChip' | 'control'>}


// When settled work last changed, as a chat app tells a thread's last reply:
// the hour today, the day before then. Work under way changes now.
const shortTime = (at: number) => new Date(at).toDateString() === new Date().toDateString()
  ? new Date(at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})
  : new Date(at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})

// The installed Gen UI catalog and conversation references share this leaf.
// Document cards own their presentation; this leaf opens referenced work.
// The catalog has no style context: its host passes the look it draws with.
// A card whose work is open beside the conversation is marked, as a selected
// thread is in a chat app. The style describes the card: its text, and
// whether it shows its agent's icon, when it changed, a frame and a fill.
export function ReferenceChip({title, detail, status, at, icon, selected = false, onOpen, hint, testID, look}: {
  title: string; detail: string; status?: Status | undefined; at?: number | undefined; icon?: ReactNode; selected?: boolean
  onOpen?: (() => void) | undefined; hint: string; testID?: string; look: Look
}) {
  const {color, scaled, radius, stroke, opacity, font, components: {referenceChip: chip, control}} = look
  const label = `Open ${title}`
  const end = onOpen && <Text style={{fontFamily: font.sans, fontWeight: font.weight.normal, ...chip.title, color: color.muted}} aria-hidden>›</Text>
  const state = status && <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(6), flexShrink: 0}}>
    <Text testID={testID && testID + '-status'} numberOfLines={1}
      style={{fontFamily: font.sans, color: status.problem ? color.danger : color.secondary, ...chip.detail,
        fontWeight: status.problem ? font.weight.semibold : font.weight.normal}}>{status.label}</Text>
  </View>
  // A reference with nothing to describe is its name on one quiet line, as a
  // group chat names who speaks; one with a description is a card.
  const minimal = !detail && !status && !icon
  if (minimal) return <Pressable accessibilityRole={onOpen ? 'button' : undefined} accessibilityLabel={onOpen ? label : undefined} accessibilityHint={onOpen ? hint : undefined}
    disabled={!onOpen}
    testID={testID} onPress={onOpen}
    style={({pressed}) => ({flexDirection: 'row', alignItems: 'center', gap: scaled(4), alignSelf: 'flex-start', minHeight: onOpen ? control.toolbar : scaled(24), opacity: pressed ? opacity.pressed : 1})}>
    <Text numberOfLines={1} style={{fontFamily: font.sans, color: color.secondary, ...chip.detail, fontWeight: font.weight.semibold}}>{title}</Text>
    {end}
  </Pressable>
  return <Pressable accessibilityRole={onOpen ? 'button' : undefined} accessibilityLabel={onOpen ? label : undefined} accessibilityHint={onOpen ? hint : undefined}
    disabled={!onOpen}
    aria-current={selected ? 'true' : undefined} testID={testID} onPress={onOpen}
    style={({pressed}) => ({flexDirection: 'row', gap: scaled(10), alignItems: 'flex-start', alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1, minHeight: scaled(52), borderRadius: radius(12),
      ...chip.border ? {borderWidth: stroke(1), borderColor: selected ? color.accent : color.border} : {},
      backgroundColor: pressed || selected ? color.fill : chip.fill ? color.panel : 'transparent',
      paddingVertical: scaled(8), paddingHorizontal: scaled(10)})}>
    {chip.icon && icon}
    <View style={{flexShrink: 1, minWidth: 0, gap: scaled(2)}}>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(8), minWidth: 0}}>
        <Text numberOfLines={1} ellipsizeMode="middle" style={{fontFamily: font.sans, flexShrink: 1, color: color.ink, ...chip.title, fontWeight: font.weight.semibold}}>{title}</Text>
        {chip.time && at !== undefined && !status?.working && <Text testID={testID && testID + '-time'} style={{fontFamily: font.sans, fontWeight: font.weight.normal, marginLeft: 'auto', color: color.muted, ...chip.detail}}>{shortTime(at)}</Text>}
      </View>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(6), minWidth: 0}}>
        {state}
        {status && !!detail && <Text style={{fontFamily: font.sans, fontWeight: font.weight.normal, color: color.muted, ...chip.detail}} aria-hidden>·</Text>}
        {!!detail && <Text numberOfLines={1} style={{fontFamily: font.sans, fontWeight: font.weight.normal, flexShrink: 1, color: color.secondary, ...chip.detail}}>{detail}</Text>}
      </View>
    </View>
    {end}
  </Pressable>
}
