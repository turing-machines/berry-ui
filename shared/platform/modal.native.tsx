import {Modal as NativeModal, BackHandler, KeyboardAvoidingView, Platform, Pressable, View} from 'react-native'
import {useEffect, useRef} from 'react'
import {SafeAreaView} from 'react-native-safe-area-context'
import type {DialogProps} from '../ui/contracts.ts'
import {useStyle} from '../ui/style.tsx'
import {viewerBackdrop} from '../ui/styles.ts'
import {useScreenActive} from '../ui/screen-activity.ts'

export function useDismiss(close: () => void, enabled: boolean) {
  enabled = useScreenActive() && enabled
  const ref = useRef<View>(null)
  useEffect(() => {if (enabled) ref.current?.focus()}, [enabled])
  useEffect(() => {
    if (!enabled) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {close(); return true})
    return () => subscription.remove()
  }, [close, enabled])
  return ref
}

// A modal at the window's start edge is a navigation drawer over the work.
export function Modal({close, children, wide, maxWidth, fullscreen, edge}: DialogProps & {fullscreen?: boolean; edge?: 'start'}) {
  const {color, scaled, radius} = useStyle()
  const active = useScreenActive()
  if (edge) return <NativeModal transparent visible={active} onRequestClose={close} animationType="none">
    <View style={{flex: 1, flexDirection: 'row', backgroundColor: color.scrim}}>
      <SafeAreaView accessibilityViewIsModal edges={['top', 'bottom', 'left']} style={{width: '85%', maxWidth: 320, backgroundColor: color.ground}}>{children}</SafeAreaView>
      <Pressable accessible={false} onPress={close} style={{flex: 1}} />
    </View>
  </NativeModal>
  return <NativeModal transparent visible={active} onRequestClose={close} animationType="none">
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{flex: 1}}>
    <SafeAreaView style={{flex: 1, backgroundColor: fullscreen ? viewerBackdrop : color.scrim, justifyContent: 'center', padding: fullscreen ? 0 : scaled(16)}}>
      <Pressable accessible={false} onPress={close} style={{position: 'absolute', inset: 0}} />
      <View accessibilityViewIsModal style={{...(fullscreen ? {flex: 1} : {maxHeight: '90%'}), width: '100%', maxWidth: fullscreen ? undefined : maxWidth ?? (wide ? 1100 : 520),
        alignSelf: 'center', backgroundColor: fullscreen ? 'transparent' : color.surface, borderRadius: fullscreen ? 0 : radius(20), overflow: 'hidden'}}>{children}</View>
    </SafeAreaView>
    </KeyboardAvoidingView>
  </NativeModal>
}
