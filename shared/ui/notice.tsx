import {Text} from './text.tsx'
import type {NoticeProps} from './contracts.ts'
import {useStyle} from './style.tsx'
import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {Button} from './button.tsx'
import {Controls} from './control-density.tsx'

// One notice for every severity. Only an error interrupts assistive technology
// (WAI-ARIA alert); a warning, success or information is a polite status.
export function Notice({severity = 'error', variant = 'inline', showAt = 0, actions, reference, style, ...props}: NoticeProps) {
  const {color, type, scaled, radius, stroke} = useStyle()
  const [dismissed, dismiss] = useState(false), [visible, show] = useState(showAt <= Date.now())
  const [details, disclose] = useState(false)
  useEffect(() => {
    if (visible) return
    const timer = setTimeout(() => show(true), Math.max(0, showAt - Date.now()))
    return () => clearTimeout(timer)
  }, [visible, showAt])
  const text = <Text {...props} role={severity === 'error' ? 'alert' : 'status'}
    accessibilityLiveRegion={severity === 'error' ? 'assertive' : 'polite'}
    style={[{color: severity === 'error' ? color.danger : severity === 'warning' ? color.ink : color.secondary, ...type.bodyMedium}, style]} />
  if (variant === 'inline') return text
  if (dismissed || !visible) return null
  // Feeds extend under window chrome. Notices keep their controls above that
  // content without changing its insets when they appear or disappear.
  // The person dismisses a notice, or its owner resolves it. Time spent on
  // another screen cannot consume a message before the person has read it.
  return <View style={{flexShrink: 0, zIndex: 1, margin: scaled(12), padding: scaled(10),
      borderWidth: stroke(), borderColor: color.border, borderRadius: radius(8), backgroundColor: color.panel}}>
    <Controls density="toolbar"><View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(8)}}>
      <View style={{flex: 1, minWidth: 0, gap: scaled(6)}}>{text}{actions}
        {details && <Text selectable style={{...type.labelSmall, color: color.secondary}}>Reference: {reference}</Text>}
      </View>
      {reference && <Button label="Show reference" icon="document" iconOnly expanded={details} onPress={() => disclose(value => !value)} />}
      <Button label="Dismiss notice" icon="close" iconOnly onPress={() => dismiss(true)} />
    </View></Controls>
  </View>
}
