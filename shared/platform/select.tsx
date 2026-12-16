import type {SelectProps} from '../ui/contracts.ts'
import {useControls} from '../ui/control-density.tsx'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {SelectLayout} from '../ui/select-layout.tsx'

// The native select owns its popup, keyboard navigation and focus. Updating an
// acknowledged value never replaces the control or the surrounding dialog.
export function Select({label, value, options, disabled = false, change}: SelectProps) {
  const {color, scaled, font, radius, type, components, stroke, opacity} = useStyle(), {density, description} = useControls()
  const compact = density !== 'comfortable'
  const selected = options.find(option => option.value === value)
  const groups: {name?: string; options: typeof options[number][]}[] = []
  for (const option of options) {
    const group = groups.at(-1)
    if (group && group.name === option.group) group.options.push(option)
    else groups.push({...option.group ? {name: option.group} : {}, options: [option]})
  }
  const choice = (option: typeof options[number]) => <option key={option.value} value={option.value} title={option.description}>{option.name}</option>
  return <SelectLayout options={options} value={value}><div style={{display: 'flex', flexDirection: 'column', gap: scaled(4), minWidth: 0, width: '100%',
    fontFamily: font.sans}}>
    <select aria-label={label} aria-description={description} value={value} aria-disabled={disabled}
      onPointerDown={event => {if (disabled) event.preventDefault()}}
      onKeyDown={event => {if (disabled && event.key !== 'Tab') event.preventDefault()}}
      onChange={event => {if (!disabled) change(event.currentTarget.value)}}
      style={{boxSizing: 'border-box', width: '100%', minWidth: 0, minHeight: scaled(compact ? 38 : 48),
        padding: `${scaled(8)}px ${scaled(11)}px`, border: `${stroke(1)}px solid ${color.border}`, borderRadius: radius(compact ? 8 : 12),
        background: color.panel, color: color.ink, font: 'inherit', ...cssType(compact ? components.input.compact : components.input.text),
        textOverflow: 'ellipsis', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? opacity.disabled : 1}}>
      {!options.some(option => option.value === value) && <option value={value} disabled>{value}</option>}
      {groups.map((group, index) => group.name ? <optgroup key={index} label={group.name}>{group.options.map(choice)}</optgroup> : group.options.map(choice))}
    </select>
    {!!selected?.description && <span style={{color: color.secondary, ...cssType(type.bodySmall)}}>{selected.description}</span>}
  </div></SelectLayout>
}
