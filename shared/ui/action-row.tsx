import type {ReactNode} from 'react'
import {View} from 'react-native'
import {Controls} from './control-density.tsx'
import type {ControlDensity} from './styles.ts'
import {useStyle} from './style.tsx'

// A wrapping group of actions has ordinary sequential focus. It is not an
// ARIA toolbar, which would require one tab stop and arrow-key navigation.
export function ActionRow({children, density = 'compact', align = 'start', inset = false}: {
  children: ReactNode; density?: ControlDensity; align?: 'start' | 'end'; inset?: boolean
}) {
  const {scaled} = useStyle()
  return <Controls density={density}><View style={{minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: align === 'end' ? 'flex-end' : 'flex-start', gap: scaled(8), paddingVertical: inset ? scaled(12) : 0}}>{children}</View></Controls>
}
