import {View} from 'react-native'
import {Button} from './button.tsx'
import {useStyle} from './style.tsx'

// A feed read away from its latest end offers the way back, floating over it.
export function LatestButton({label, bottom, disabled, onPress}: {label: string; bottom: number; disabled: boolean; onPress(): void}) {
  const {color, radius, shadow, stroke} = useStyle()
  return <View style={{position: 'absolute', bottom, alignSelf: 'center', backgroundColor: color.surface, borderRadius: radius(22),
    borderWidth: stroke(1), borderColor: color.border, boxShadow: shadow(3, 10)}}>
    <Button label={label} icon="down" iconOnly disabled={disabled} onPress={onPress} />
  </View>
}
