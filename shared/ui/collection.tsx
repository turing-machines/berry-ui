import type {IconName} from './glyphs.ts'
import {Children, type ReactNode} from 'react'
import {Image, View} from 'react-native'
import {Text} from './text.tsx'
import {TextField} from './text-field.tsx'
import {Icon} from './icon.tsx'
import {useStyle} from './style.tsx'
import {Controls} from './control-density.tsx'
import {CloseButton} from './close-button.tsx'
import {useContainerLayout} from '../platform/layout'
import {Card, CardHeader} from './card.tsx'
import {ActionRow} from './action-row.tsx'
import type {CardProps} from './contracts.ts'
export {Disclosure as Details} from './disclosure.tsx'

export type CollectionCardProps = Omit<CardProps, 'children' | 'variant' | 'padding' | 'gap'> & Readonly<{
  title: string; description?: string | undefined; icon?: ReactNode; subtitle?: ReactNode
  menu?: ReactNode; actions?: ReactNode; children?: ReactNode
}>

// Catalog families specialize content and actions while sharing one anatomy.
export function CollectionCard({title, description, icon, subtitle, menu, actions, children, ...props}: CollectionCardProps) {
  const {color, components: {card}} = useStyle()
  return <Card {...props} variant="compact" grow>
    <CardHeader title={title} icon={icon} subtitle={subtitle} actions={menu} />
    {description !== undefined && <Text numberOfLines={2} style={{minHeight: card.description.lineHeight * 2, color: color.secondary, ...card.description}}>{description}</Text>}
    {children}
    {!!actions && <ActionRow density="toolbar">{actions}</ActionRow>}
  </Card>
}

// Cards use the width they have: as many equal columns as keep each at least
// its readable width.
export function CollectionGrid({children, column = 352}: {children: ReactNode; column?: number}) {
  const {scaled} = useStyle(), [{width}, layout] = useContainerLayout(), gap = scaled(16)
  const columns = Math.max(1, Math.floor((width + gap) / (scaled(column) + gap))), cell = columns === 1 ? '100%' as const : (width - gap * (columns - 1)) / columns
  return <View {...layout} style={{flexDirection: 'row', flexWrap: 'wrap', gap}}>
    {Children.map(children, child => <View style={{width: cell}}>{child}</View>)}
  </View>
}

export function CollectionSearch({label, value, onChange}: {label: string; value: string; onChange(value: string): void}) {
  const {color} = useStyle()
  return <TextField accessibilityLabel={label} placeholder={label} value={value} onChangeText={onChange} returnKeyType="search"
    leading={<Icon name="search" size={18} color={color.muted} />}
    trailing={!!value && <Controls density="toolbar"><CloseButton label={`Clear ${label.toLowerCase()}`} onPress={() => onChange('')} /></Controls>} />
}

export function CollectionEmpty({icon, title, description, children}: {icon: IconName; title: string; description: string; children?: ReactNode}) {
  const {color, scaled, font, type} = useStyle()
  return <View style={{alignItems: 'center', paddingVertical: scaled(48), paddingHorizontal: scaled(20), gap: scaled(12)}}>
    <CollectionIcon icon={icon} />
    <Text style={{color: color.ink, fontWeight: font.weight.semibold, ...type.titleSmall, textAlign: 'center'}}>{title}</Text>
    <Text style={{color: color.secondary, ...type.bodyMedium, maxWidth: scaled(400), textAlign: 'center'}}>{description}</Text>
    {children}
  </View>
}

export function CollectionIcon({icon, image}: {icon: IconName; image?: string | null}) {
  const {color, scaled, radius} = useStyle()
  return <View style={{width: scaled(44), height: scaled(44), flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius(14), backgroundColor: color.accentSoft}}>
    {image ? <Image accessible={false} source={{uri: image}} resizeMode="contain" style={{width: scaled(34), height: scaled(34)}} />
      : <Icon name={icon} size={22} color={color.accent} />}
  </View>
}

export function StatusLabel({label, attention = false}: {label: string; attention?: boolean}) {
  const {color, scaled, radius, type} = useStyle()
  return <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(6)}}>
    <View style={{width: scaled(6), height: scaled(6), borderRadius: radius(3), backgroundColor: attention ? color.danger : color.muted}} />
    <Text style={{color: attention ? color.danger : color.secondary, ...type.bodyMedium}}>{label}</Text>
  </View>
}

export function Tag({children}: {children: ReactNode}) {
  const {color, scaled, radius, type} = useStyle()
  return <View style={{alignSelf: 'flex-start', borderRadius: radius(100), paddingVertical: scaled(2), paddingHorizontal: scaled(7), backgroundColor: color.fill}}>
    <Text style={{color: color.secondary, ...type.labelSmall}}>{children}</Text>
  </View>
}

/** Join names as an English list: "A", "A and B", "A, B and C". */
export function listText(items: readonly string[]) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

export function displayName({title, name}: {title?: string; name: string}) {
  return title ?? name.replace(/[_-]+/g, ' ').replace(/^./, letter => letter.toUpperCase())
}
