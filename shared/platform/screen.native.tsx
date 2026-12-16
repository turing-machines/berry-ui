import {View} from 'react-native'
import type {ScreenViewProps} from '../ui/contracts.ts'

export function ScreenView({active, children, element}: ScreenViewProps) {
  return <View ref={element} pointerEvents={active ? 'auto' : 'none'} accessibilityElementsHidden={!active}
    importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    style={{position: 'absolute', inset: 0, minWidth: 0, minHeight: 0, opacity: active ? 1 : 0, zIndex: active ? 1 : 0}}>{children}</View>
}
