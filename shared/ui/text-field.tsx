import {forwardRef, useId} from 'react'
import {Platform, View} from 'react-native'
import {Text, TextInput} from './text.tsx'
import type {TextFieldProps} from './contracts.ts'
import {useStyle} from './style.tsx'
import {Notice} from './notice.tsx'
import {useControls} from './control-density.tsx'
import {ActionRow} from './action-row.tsx'

// The caller owns the draft and validation. This leaf owns its name, explanatory
// relations, focus handle and appearance on both renderer families.
export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField({
  label, description, error, leading, trailing, actions, fieldWidth = 'full', style, accessibilityHint, ...input
}, ref) {
  const {color, scaled, font, radius, type, components, stroke} = useStyle(), id = useId(), {density, description: rowDescription} = useControls()
  const compact = density !== 'comfortable'
  const maxWidth = fieldWidth === 'full' ? undefined : components.input.widths[fieldWidth]
  const hint = [...new Set([accessibilityHint, description, rowDescription, error].filter(Boolean))].join('. ') || undefined
  const describedBy = [description && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ')
  return <View style={{gap: scaled(6), minWidth: 0}}>
    {!!label && <Text style={{color: color.secondary, ...type.bodyMedium, fontWeight: font.weight.medium}}>{label}</Text>}
    <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(8)}}>
    <View style={{flexGrow: 1, flexBasis: actions ? Math.min(maxWidth ?? scaled(200), scaled(200)) : 0, minWidth: 0, maxWidth, flexDirection: 'row', alignItems: 'center', backgroundColor: compact ? color.panel : color.surface,
      borderWidth: stroke(1), borderColor: error ? color.danger : color.border, borderRadius: radius(compact ? 8 : 12)}}>
      {!!leading && <View style={{paddingLeft: scaled(12)}}>{leading}</View>}
      <TextInput {...input} ref={ref} placeholderTextColor={input.placeholderTextColor ?? color.muted}
        accessibilityLabel={input.accessibilityLabel ?? label} accessibilityHint={hint}
        {...(Platform.OS === 'web' ? {'aria-describedby': describedBy || undefined, 'aria-description': hint, 'aria-invalid': !!error} : {})}
        style={[{flex: 1, minWidth: 0, minHeight: input.multiline ? Math.max(components.control.comfortable, scaled(96)) : components.control[compact ? 'compact' : 'comfortable'], padding: scaled(compact ? 10 : 12),
          ...compact ? components.input.compact : components.input.text, color: color.ink, textAlignVertical: input.multiline ? 'top' : 'center'}, style]} />
      {trailing}
    </View>
    {!!actions && <ActionRow density={density}>{actions}</ActionRow>}
    </View>
    {!!description && <Text nativeID={`${id}-help`} style={{color: color.secondary, ...type.bodyMedium}}>{description}</Text>}
    {!!error && <Notice nativeID={`${id}-error`}>{error}</Notice>}
  </View>
})
