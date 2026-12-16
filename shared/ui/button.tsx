import type {ButtonProps} from './contracts.ts'
import {Icon} from './icon.tsx'
import {useId} from 'react'
import {Platform, Pressable, View} from 'react-native'
import {Text} from './text.tsx'
import { useStyle } from './style.tsx'
import {useControls} from './control-density.tsx'
import {selectedBackground} from './styles.ts'

export function Button({ ref, label, accessibilityLabel, onPress, disabled = false, icon, primary = false, quiet = false, iconOnly = false, tabIndex, selected, popup, expanded, attention }: ButtonProps) {
  const { color, scaled, radius, font, selection, type, opacity, stroke, components} = useStyle(), {density, labelSize} = useControls()
  const dense = density === 'compact', small = density === 'toolbar'
  const labelType = (labelSize ?? (dense || small ? 'medium' : 'large')) === 'large' ? type.labelLarge : type.labelMedium
  // A primary action that cannot run yet reads as plainly inactive, not as a
  // faded accent that looks broken.
  const idle = primary && disabled
  // A style that marks selection by ink alone gives the selected control its
  // strongest ink and weight, never a fill.
  const marked = selected && selection === 'ink'
  const ink = idle ? color.muted : primary ? color.onAccent : marked ? color.ink : selected ? color.accent : color.secondary
  const size = components.control[iconOnly && dense ? 'comfortable' : density], dot = useId()
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    {...{dataSet: {control: density}}}
    aria-pressed={Platform.OS === 'web' ? selected : undefined}
    accessibilityState={Platform.OS !== 'web' && selected !== undefined ? {selected} : undefined}
    aria-expanded={expanded} aria-haspopup={popup} aria-describedby={attention ? dot : undefined} tabIndex={tabIndex} disabled={disabled}
    onPress={event => {event.stopPropagation(); onPress()}}
    {...(Platform.OS === 'web' && iconOnly ? {title: label} : {})}
    style={({ pressed, hovered }: {pressed: boolean; hovered?: boolean}) => ({ minWidth: size, maxWidth: '100%', minHeight: size, paddingHorizontal: scaled(quiet ? 8 : small ? iconOnly ? 4 : 8 : iconOnly ? 10 : 14), borderRadius: radius(small ? 6 : dense ? 8 : 12),
      borderWidth: iconOnly || quiet ? 0 : stroke(), borderColor: primary ? 'transparent' : selected ? color.accent : color.border,
      backgroundColor: idle ? color.fill : primary ? color.accent : selected ? selectedBackground({color, selection}) : pressed || quiet && hovered ? color.fill : iconOnly || quiet ? 'transparent' : color.surface, opacity: idle ? 1 : disabled ? opacity.disabled : pressed && primary ? opacity.pressed : 1, alignItems: quiet ? 'flex-start' : 'center', justifyContent: 'center' })}>
    <View style={{ minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: scaled(small ? 5 : 7) }}>{icon && <Icon name={icon} size={small ? 15 : 18} color={ink} />}
      {!iconOnly && <Text numberOfLines={quiet ? 1 : undefined} style={{ flexShrink: 1, color: ink, ...labelType, fontWeight: marked ? font.weight.bold : quiet && !selected ? font.weight.normal : font.weight.semibold }}>{label}</Text>}</View>
    {!!attention && <View nativeID={dot} testID="attention" role="img" aria-label={attention} style={{position: 'absolute', top: scaled(3), right: scaled(3),
      width: scaled(8), height: scaled(8), borderRadius: radius(4), borderWidth: stroke(1.5), borderColor: color.ground, backgroundColor: color.accent}} />}
  </Pressable>
}
