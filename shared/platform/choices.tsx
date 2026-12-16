import {useId} from 'react'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'

import type {ChoicesProps} from '../ui/contracts.ts'

// Native HTML owns checked semantics, focus, Space and radio arrow navigation.
export function Choices({label,options,selected,multiple=false,disabled,change}:ChoicesProps) {
  const name=useId(),{color, scaled, radius, font, type, selection, stroke, opacity, components}=useStyle()
  return <div role={multiple?'group':'radiogroup'} aria-label={label} style={{display:'flex',flexDirection:'column',gap:scaled(8),minWidth:0,width:'100%'}}>
    {options.map(option=>{
      const checked=selected.includes(option.id)
      return <label key={option.id} style={{display:'flex',alignItems:'flex-start',gap:scaled(10),boxSizing:'border-box',minWidth:0,maxWidth:'100%',minHeight:components.control.comfortable,
        padding:scaled(12),border:`${stroke(1)}px solid `+(checked?color.accent:color.border),borderRadius:radius(10),background:checked&&selection==='fill'?color.accentSoft:color.panel,
        color:color.ink,opacity:disabled?opacity.disabled:1,cursor:disabled?'default':'pointer',fontFamily:font.sans,...cssType(type.labelLarge),fontWeight:checked&&selection==='ink'?font.weight.bold:font.weight.normal}}>
        <input type={multiple?'checkbox':'radio'} name={name} aria-label={option.label} checked={checked} disabled={disabled} onChange={()=>change(option.id)}
          style={{accentColor:color.accent,width:scaled(18),height:scaled(18),flexShrink:0,margin:'2px 0 0'}} />
        <span style={{minWidth:0,overflowWrap:'anywhere'}}>{option.label}{option.description && <span style={{display:'block',color:color.secondary,...cssType(type.bodyMedium)}}>{option.description}</span>}</span>
      </label>
    })}
  </div>
}
