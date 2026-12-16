import type {CheckboxProps} from '../ui/contracts.ts'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'


/** Native HTML supplies Space-key activation, checked semantics and form focus. */
export function Checkbox({label, accessibilityLabel, checked, disabled, change}: CheckboxProps) {
  const {color, scaled, font, type, components} = useStyle()
  return <label style={{display: 'flex', alignItems: 'center', gap: scaled(8), minHeight: components.control.comfortable, paddingInline: scaled(12),
    color: disabled ? color.secondary : color.ink, cursor: disabled ? 'default' : 'pointer',
    fontFamily: font.sans, ...cssType(type.labelLarge)}}>
    <input type="checkbox" aria-label={accessibilityLabel} checked={checked} disabled={disabled} onChange={change}
      style={{accentColor: color.accent, width: scaled(18), height: scaled(18), margin: 0}} />
    {label}
  </label>
}
