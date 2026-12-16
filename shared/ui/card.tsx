import type {ReactNode} from 'react'
import {Pressable, View, type StyleProp, type ViewStyle} from 'react-native'
import {useStyle} from './style.tsx'
import {cardFieldLayout, cardSurface} from './styles.ts'
import type {CardProps} from './contracts.ts'
import type {CardField} from './card-fields.ts'
import {Text} from './text.tsx'
import {Controls} from './control-density.tsx'
import type {Status} from './status.ts'

// A card owns its frame and interaction surface; feature views supply content.
export function Card({children, ref, selected = false, grow = false, framed = true, variant = 'standard', padding, gap, testID, onPress, accessibilityLabel, disabled = false, style: placement}: CardProps) {
  const look = useStyle(), {color, scaled, opacity} = look, metrics = look.components.card.variants[variant]
  const style = {...framed ? cardSurface(look, variant, selected) : {}, minWidth: 0, ...grow ? {flexGrow: 1} : {},
    padding: padding === undefined ? framed ? metrics.padding : 0 : scaled(padding), gap: gap === undefined ? metrics.gap : scaled(gap)}
  return onPress ? <Pressable ref={ref} testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress}
    style={({pressed, hovered}: {pressed: boolean; hovered?: boolean}) => [style, placement, {opacity: disabled ? opacity.disabled : 1,
      borderColor: selected || hovered ? color.accent : color.border, backgroundColor: pressed || hovered ? color.panel : color.surface}]}>{children}</Pressable>
    : <View ref={ref} testID={testID} accessibilityLabel={accessibilityLabel} style={[style, placement]}>{children}</View>
}

// Identity, status and controls keep their slots when content expands or moves.
// A structured document replaces the field values with its editors in this slot.
export function CardHeader({title, icon, subtitle, actions, status, fields, body, testID, style}: {
  title: string; icon?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; status?: Status | undefined
  fields?: readonly CardField[] | undefined; body?: ReactNode; testID?: string; style?: StyleProp<ViewStyle>
}) {
  const look = useStyle(), {color, font, scaled, type, components: {card}} = look
  const inset = fields?.length ? cardFieldLayout(look).padding : 0
  return <View testID={testID} style={[{minHeight: card.headerHeight, flexDirection: 'row', alignItems: 'flex-start', gap: scaled(10)}, style]}>
    {!!icon && <View style={{paddingTop: inset}}>{icon}</View>}
    <View style={{flex: 1, minWidth: 0, minHeight: 0, alignSelf: 'stretch', gap: scaled(4)}}>
      {fields?.length ? !body && <CardFields fields={fields} /> : <>
        {!!title && <Text numberOfLines={1} style={{color: color.ink, fontWeight: font.weight.semibold, ...card.title}}>{title}</Text>}
        {subtitle}
      </>}
      {body}
    </View>
    {(!!status?.label || !!actions) && <View style={{flexDirection: 'row', alignItems: 'flex-start', gap: scaled(8), paddingTop: inset}}>
      {!!status?.label && <Text testID={testID && testID + '-status'} accessibilityLiveRegion="polite"
        style={{...type.bodySmall, color: status.problem ? color.danger : color.secondary}}>{status.label}</Text>}
      {!!actions && <Controls density="toolbar">{actions}</Controls>}
    </View>}
  </View>
}

export function CardFields({fields}: {fields: readonly CardField[]}) {
  const look = useStyle(), {color} = look, field = cardFieldLayout(look)
  return <View>{fields.map(item => <View key={item.label} testID={'card-field-' + item.label}
    style={{minHeight: field.height, flexDirection: 'row', alignItems: 'flex-start', gap: field.gap,
      paddingVertical: field.padding, borderBottomWidth: look.stroke(), borderBottomColor: color.border}}>
    <Text style={{...field.text, width: field.labelWidth, color: color.secondary}}>{item.label}</Text>
    <Text numberOfLines={1} style={{...field.text, flex: 1, minWidth: 0, color: color.ink}}>{item.value}</Text>
  </View>)}</View>
}
