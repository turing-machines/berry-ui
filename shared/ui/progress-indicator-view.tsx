import {useEffect, useRef} from 'react'
import {Animated, Easing, Platform, View} from 'react-native'
import type {ResolvedStyle} from './styles.ts'

// Features supply the work's name and its available space. The active style
// owns its drawing and motion; no platform spinner brings a second design.
export type ProgressIndicatorProps = Readonly<{label: string; size?: 'small' | 'medium' | 'large'; fill?: boolean; value?: number}>
export function ProgressIndicatorView({label, size = 'medium', fill = false, value, active, look}: ProgressIndicatorProps & {active: boolean;
  look: Readonly<{color: Pick<ResolvedStyle['color'], 'accent' | 'border'>; components: Pick<ResolvedStyle['components'], 'progress'>; reducedMotion: boolean}>}) {
  const {color, components: {progress}, reducedMotion} = look
  const phase = useRef(new Animated.Value(0)).current, diameter = progress[size]
  useEffect(() => {
    phase.setValue(0)
    if (reducedMotion || !active || value !== undefined) return
    const loop = Animated.loop(Animated.timing(phase, {toValue: 1, duration: progress.duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web', isInteraction: false}))
    loop.start()
    return () => {loop.stop(); phase.setValue(0)}
  }, [phase, progress.appearance, progress.duration, reducedMotion, active, value])
  if (value !== undefined) {
    const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
    // Both native and web renderers consume ARIA values; the grouped native
    // accessibilityValue property is silently dropped by React Native Web.
    return <View accessibilityRole="progressbar" accessibilityLabel={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      style={{height: progress.stroke * 2, minWidth: diameter * 6, alignSelf: 'stretch', borderRadius: progress.stroke, backgroundColor: color.border, overflow: 'hidden'}}>
      <View style={{width: `${percent}%`, height: '100%', backgroundColor: color.accent}} />
    </View>
  }
  const indicator = <View accessibilityRole="progressbar" accessibilityLabel={label} aria-busy
    testID="progress-indicator" {...{dataSet: {progressAppearance: progress.appearance, progressSize: size, reducedMotion}}}
    style={{width: diameter, height: diameter, flexShrink: 0, alignSelf: 'center', alignItems: 'center', justifyContent: 'center'}}>
    <Animated.View aria-hidden accessible={false} style={progress.appearance === 'ring'
      ? {width: diameter, height: diameter, borderRadius: diameter / 2, borderWidth: Math.min(progress.stroke, diameter / 6),
        borderColor: color.border, borderTopColor: color.accent, borderRightColor: color.accent,
        transform: [{rotate: phase.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']})}]}
      : {width: diameter / 2, height: diameter / 2, borderRadius: diameter / 4, backgroundColor: color.accent,
        opacity: phase.interpolate({inputRange: [0, 0.5, 1], outputRange: [1, 0.3, 1]})}} />
  </View>
  return fill ? <View style={{flex: 1, minWidth: diameter, minHeight: diameter, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center'}}>{indicator}</View> : indicator
}
