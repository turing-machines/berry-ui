import {useId, useState, type ReactNode} from 'react'
import {Pressable, View} from 'react-native'
import {Text} from './text.tsx'
import {Icon} from './icon.tsx'
import {useStyle} from './style.tsx'
import {Card} from './card.tsx'
import {List} from './list.tsx'
import {useControls} from './control-density.tsx'

// Revealing existing content is a disclosure, with one shared hit target and
// accessibility state. It has no command-button frame.
export function DisclosureToggle({label, accessibilityLabel, expanded, controls, onPress, children}: {
  label: string; accessibilityLabel?: string; expanded: boolean; controls?: string | undefined; onPress(): void; children?: ReactNode
}) {
  const {color, scaled, type, components, opacity} = useStyle(), {density} = useControls()
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} aria-expanded={expanded} aria-controls={controls}
    onPress={onPress} style={({pressed}) => ({minHeight: components.control[density], flexDirection: 'row', alignItems: 'center',
      gap: scaled(6), alignSelf: 'flex-start', maxWidth: '100%', opacity: pressed ? opacity.pressed : 1})}>
    <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={14} color={color.muted} />
    {children ?? <Text style={{color: color.secondary, ...density === 'comfortable' ? type.labelLarge : type.labelMedium, flexShrink: 1}}>{label}</Text>}
  </Pressable>
}

/** Groups expand in document flow. The surrounding page or dialog owns scrolling. */
export function Disclosure({label = 'Technical details', description, actions, children, collapsible = true, variant = 'details'}: {
  label?: string; description?: string | undefined; actions?: ReactNode; children: ReactNode
  collapsible?: boolean; variant?: 'details' | 'section'
}) {
  const {color, scaled, font, radius, type, components} = useStyle(), [open, setOpen] = useState(false), contentId = useId()
  const padding = components.card.variants.standard.padding
  const section = variant === 'section', gap = scaled(section ? 12 : 8)
  const title = <Text accessibilityRole={collapsible ? undefined : 'header'} style={{color: section ? color.ink : color.secondary,
    ...section ? type.titleSmall : type.labelLarge, fontWeight: section ? font.weight.semibold : font.weight.normal, flexShrink: 1}}>{label}</Text>
  const heading = <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: scaled(16), rowGap: scaled(6),
    ...section ? {paddingHorizontal: padding, paddingTop: scaled(collapsible ? 8 : 18), paddingBottom: scaled(collapsible && !open ? 8 : 18)} : {}}}>
    <View style={{minWidth: 0, flexGrow: 1, flexShrink: 1, gap: scaled(4)}}>
      {collapsible ? <DisclosureToggle label={label} expanded={open} controls={open ? contentId : undefined}
        onPress={() => setOpen(value => !value)}>{title}</DisclosureToggle> : title}
      {!!description && <Text style={{color: color.secondary, ...type.bodyMedium}}>{description}</Text>}
    </View>
    {actions}
  </View>
  const content = (!collapsible || open) && <View nativeID={contentId} testID="details-content" accessibilityLabel={`${label} content`}
    style={{minWidth: 0, flexShrink: 0, gap, ...(section
      ? {paddingHorizontal: padding, paddingBottom: scaled(16)}
      : {padding: scaled(14), borderRadius: radius(10), backgroundColor: color.fill})}}>{section ? <List>{children}</List> : children}</View>
  return section ? <Card padding={0} gap={0}>{heading}{content}</Card>
    : <View style={{minWidth: 0, flexShrink: 0, gap}}>{heading}{content}</View>
}
