import {useState} from 'react'
import {Pressable} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import type {SelectProps} from '../ui/contracts.ts'
import {useControls} from '../ui/control-density.tsx'
import {useStyle} from '../ui/style.tsx'
import {Dialog} from '../ui/dialog.tsx'
import {Choices} from './choices'
import {SelectLayout} from '../ui/select-layout.tsx'

export function Select({label, value, options, disabled = false, change}: SelectProps) {
  const {color, scaled, radius, type, stroke, opacity, components} = useStyle(), {description, density} = useControls(), [open, setOpen] = useState(false)
  const selected = options.find(option => option.value === value)
  return <SelectLayout options={options} value={value}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={description}
      accessibilityState={{disabled, expanded: open}} disabled={disabled} onPress={() => setOpen(true)}
      style={({pressed}) => ({minHeight: components.control.comfortable, minWidth: 0, borderWidth: stroke(1), borderColor: color.border, borderRadius: radius(8),
        paddingHorizontal: scaled(11), flexDirection: 'row', alignItems: 'center', gap: scaled(8),
        backgroundColor: pressed ? color.fill : color.panel, opacity: disabled ? opacity.disabled : 1})}>
      <Text numberOfLines={1} style={{flex: 1, color: color.ink, ...(density === 'comfortable' ? components.input.text : components.input.compact)}}>{selected?.name ?? value}</Text>
      <Icon name="chevron-down" size={14} color={color.muted} />
    </Pressable>
    {!!selected?.description && <Text style={{color: color.secondary, ...type.bodySmall}}>{selected.description}</Text>}
    {open && <Dialog title={label} close={() => setOpen(false)}>
      <Choices label={label} selected={[value]} disabled={disabled} options={options.map(option => ({id: option.value,
        label: option.name, ...option.description || option.group ? {description: [option.group, option.description].filter(Boolean).join(' · ')} : {}}))}
        change={next => {setOpen(false); if (next !== value) change(next)}} />
    </Dialog>}
  </SelectLayout>
}
