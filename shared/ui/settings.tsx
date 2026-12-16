import {Children, type ReactNode} from 'react'
import {Platform, Pressable, Switch, View} from 'react-native'
import {Text} from './text.tsx'
import {Icon} from './icon.tsx'
import type {TextFieldProps} from './contracts.ts'
import type {IconName} from './glyphs.ts'
import {TextField} from './text-field.tsx'
import {Controls, useControls} from './control-density.tsx'
import {useStyle} from './style.tsx'
import {Disclosure} from './disclosure.tsx'

export function SettingsSection({title, description, children, collapsible = false, actions}: {
  title: string; description?: string; children: ReactNode; collapsible?: boolean; actions?: ReactNode
}) {
  return <Controls density="compact"><Disclosure label={title} description={description} actions={actions} collapsible={collapsible} variant="section">
    {children}
  </Disclosure></Controls>
}

/** Slots compose controls, values and actions without owning their drafts. */
export function SettingRow({label, description, children, stacked = false, compact = true, controlWidth = 'field', hint}: {
  label: string; description?: string | undefined; children: ReactNode; stacked?: boolean; compact?: boolean; controlWidth?: 'field' | 'content'; hint?: string | undefined
}) {
  const {color, scaled, font, type, components} = useStyle(), intrinsic = controlWidth === 'content'
  return <Controls density="compact" description={description}><View testID="setting-row" style={{minWidth: 0, maxWidth: intrinsic ? components.input.widths.wide : undefined,
    flexDirection: stacked ? 'column' : 'row', flexWrap: stacked || intrinsic ? 'nowrap' : 'wrap',
    alignItems: stacked ? 'stretch' : 'center', columnGap: scaled(compact ? 16 : 24), rowGap: scaled(8), paddingVertical: scaled(compact ? 6 : 12)}}>
    <View style={{minWidth: 0, gap: scaled(4), ...(stacked ? {width: '100%' as const} : {flexBasis: intrinsic ? 0 : scaled(compact ? 120 : 240), flexGrow: 1, flexShrink: 1})}}>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(8)}}>
        <Text style={{color: color.ink, ...type.labelLarge, fontWeight: font.weight.medium, flexShrink: 1}}>{label}</Text>
        {!!hint && <Text style={{color: color.muted, ...type.labelSmall}}>{hint}</Text>}
      </View>
      {!!description && <Text selectable style={{color: color.secondary, ...type.bodySmall, maxWidth: scaled(380)}}>{description}</Text>}
    </View>
    <View style={{minWidth: 0, gap: scaled(6), ...(stacked ? {width: '100%' as const} : intrinsic ? {flexShrink: 0}
      : {flexBasis: scaled(compact ? 150 : 280), flexGrow: 1, flexShrink: 1, maxWidth: scaled(320)})}}>{children}</View>
  </View></Controls>
}

/** Column count follows the containing surface, including narrow docks. */
export function SettingsGrid({children}: {children: ReactNode}) {
  const {scaled} = useStyle()
  return <View testID="settings-grid" style={{flexDirection: 'row', flexWrap: 'wrap', columnGap: scaled(24), alignItems: 'flex-start'}}>
    {Children.map(children, child => <View style={{flexBasis: scaled(340), flexGrow: 1, flexShrink: 1, minWidth: 0}}>{child}</View>)}
  </View>
}

export function SettingsField({label, description, ...props}: TextFieldProps & {label: string}) {
  return <SettingRow label={label} description={description}><TextField {...props} accessibilityLabel={props.accessibilityLabel ?? label} accessibilityHint={description} /></SettingRow>
}

export function SettingsChoices<T extends string>({options, value, change, disabled = false}: {
  options: readonly {value: T; label: string; accessibilityLabel?: string; icon?: IconName}[];
  value: T; change(value: T): void; disabled?: boolean
}) {
  const {color, scaled, radius, font, selection, type, stroke, opacity, components} = useStyle(), filled = selection === 'fill'
  // Grouped choices share toolbar metrics; the style owner preserves native touch targets.
  return <View style={{flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start', maxWidth: '100%', padding: scaled(3), gap: scaled(2), borderRadius: radius(10), backgroundColor: color.panel,
    borderWidth: stroke(1), borderColor: color.border}}>
    {options.map(option => <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.accessibilityLabel ?? option.label}
      aria-pressed={Platform.OS === 'web' ? value === option.value : undefined}
      accessibilityState={Platform.OS === 'web' ? undefined : {selected: value === option.value}} disabled={disabled} onPress={() => change(option.value)}
      style={({pressed}) => ({minHeight: components.control.toolbar, paddingHorizontal: scaled(11), borderRadius: radius(7), flexDirection: 'row', alignItems: 'center', gap: scaled(6),
        borderWidth: stroke(1), borderColor: value === option.value && filled ? color.border : 'transparent',
        backgroundColor: value === option.value && filled ? color.surface : pressed ? color.fill : 'transparent', opacity: disabled ? opacity.disabled : 1})}>
      {!!option.icon && <Icon name={option.icon} size={15} color={value === option.value ? color.ink : color.secondary} />}
      <Text style={{color: value === option.value ? color.ink : color.secondary, ...type.bodySmall, fontWeight: value === option.value ? filled ? font.weight.semibold : font.weight.bold : font.weight.normal}}>{option.label}</Text>
    </Pressable>)}
  </View>
}

type ToggleProps = {label: string; value: boolean; disabled?: boolean; change(value: boolean): void}

export function SettingsToggleRow({label, description, accessibilityLabel, ...toggle}: ToggleProps & {description?: string | undefined; accessibilityLabel?: string}) {
  return <SettingRow label={label} description={description} controlWidth="content">
    <SettingsToggle {...toggle} label={accessibilityLabel ?? label} />
  </SettingRow>
}

export function SettingsToggle({label, value, disabled = false, change}: ToggleProps) {
  const {color, components} = useStyle(), {description, density} = useControls()
  return <View style={{alignSelf: 'flex-start', minHeight: components.control[density], justifyContent: 'center'}}>
    <Switch accessibilityLabel={label} accessibilityHint={description} value={value} disabled={disabled} onValueChange={change}
      hitSlop={Platform.OS === 'web' ? undefined : 12}
      trackColor={{false: color.border, true: color.accent}} thumbColor={color.onAccent}
      {...(Platform.OS === 'web' ? {activeThumbColor: color.onAccent, 'aria-description': description} : {})} />
  </View>
}
