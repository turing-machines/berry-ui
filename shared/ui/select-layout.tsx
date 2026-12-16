import {useState, type ReactNode} from 'react'
import {ScrollView, View} from 'react-native'
import type {SelectProps} from './contracts.ts'
import {useControls} from './control-density.tsx'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'

// Measure all labels independently of the selected value and available width.
// Both platforms reserve the same 30% text margin plus control chrome.
export function SelectLayout({options, value, children}: Pick<SelectProps, 'options' | 'value'> & {children: ReactNode}) {
  const [textWidth, setTextWidth] = useState(0)
  const {components, scaled, stroke} = useStyle(), {density} = useControls()
  const text = density === 'comfortable' ? components.input.text : components.input.compact
  const labels = options.map(option => option.name)
  if (!options.some(option => option.value === value)) labels.push(value)
  return <View style={{alignSelf: 'flex-start', minWidth: 0, maxWidth: '100%', width: textWidth ? Math.ceil(textWidth * 1.3 + scaled(44) + stroke(2)) : undefined}}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={{position: 'absolute', width: 0, height: 0, overflow: 'hidden', opacity: 0}}>
      <ScrollView horizontal scrollEnabled={false} onContentSizeChange={width => setTextWidth(width)}>
        <Text style={text}>{labels.join('\n')}</Text>
      </ScrollView>
    </View>
    {children}
  </View>
}
