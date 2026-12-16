import type {ReactNode} from 'react'
import {View} from 'react-native'
import {Screen} from './screen.tsx'

// Hiding releases layout space and input, not the pane's contents or geometry.
// Sidebar and dock share this placement; their owners choose what is open.
export function SidePane({side, visible, docked, width, top = 0, children}: {
  side: 'left' | 'right'; visible: boolean; docked: boolean; width: number; top?: number; children: ReactNode
}) {
  return <View pointerEvents="box-none" style={{minHeight: 0,
    ...docked ? {width, marginTop: top, ...!visible ? {position: 'absolute', [side]: 0, top: 0, bottom: 0} as const : {}}
      : {position: 'absolute', inset: 0, top}}}>
    <Screen active={visible}>{children}</Screen>
  </View>
}
