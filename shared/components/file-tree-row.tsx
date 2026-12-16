import type {Ref} from 'react'
import {Pressable, View, type PressableProps} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import {useStyle} from '../ui/style.tsx'
import {fileIcon} from '../attachment.ts'

export function FileTreeRow({ref, name, kind, depth, selected = false, expanded = false, ...control}: PressableProps & {
  ref?: Ref<View>; name: string; kind: string; depth: number; selected?: boolean; expanded?: boolean
}) {
  const {color, scaled, radius, selection, font, type, components} = useStyle(), folder = kind === 'directory'
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={name} aria-current={selected ? 'true' : undefined}
    aria-expanded={folder ? expanded : undefined} disabled={!folder && kind !== 'file'} {...control}
    style={({pressed}) => ({flexDirection: 'row', alignItems: 'center', gap: scaled(6), minHeight: components.control.toolbar,
      paddingLeft: scaled(8 + depth * 14), paddingRight: scaled(8), borderRadius: radius(6),
      backgroundColor: selected && selection === 'fill' ? color.accentSoft : pressed ? color.fill : 'transparent'})}>
    <Icon name={folder ? expanded ? 'chevron-down' : 'chevron-right' : fileIcon(name)} size={14} color={color.secondary} />
    <Text numberOfLines={1} style={{flex: 1, color: selected ? selection === 'ink' ? color.ink : color.accent : kind === 'file' || folder ? color.ink : color.muted,
      ...type.bodyMedium, fontWeight: selected && selection === 'ink' ? font.weight.bold : font.weight.normal}}>{name}</Text>
  </Pressable>
}
