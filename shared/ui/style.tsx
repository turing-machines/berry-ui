import type {Storage} from '../storage.ts'
import {createContext, useContext, useEffect, useMemo, useState, type ReactNode} from 'react'
import {AccessibilityInfo, Platform, useColorScheme} from 'react-native'
import {ThemeStyles, usePresentedAppearance} from '../platform/theme-styles'
import {styleIds, resolveStyle, type ResolvedStyle, type StyleId, type ThemeMode} from './styles.ts'
import {usePreference} from './preference.ts'
import type {AppearanceObserver} from './contracts.ts'

type StyleSettings = Readonly<{styles: readonly StyleId[]; mode: ThemeMode; setMode(mode: ThemeMode): void; setStyle(style: StyleId): void; error: string}>
type Appearance = ResolvedStyle & Readonly<{reducedMotion: boolean}>
const Context = createContext<Appearance | undefined>(undefined)
const Settings = createContext<StyleSettings | undefined>(undefined)

export const AppearanceProvider = Context.Provider

// A client's ordered selection controls availability and its default together.
export function StyleProvider({storage, children, onPresented, styles: available = styleIds}: {
  storage?: Storage; children: ReactNode; onPresented?: AppearanceObserver; styles?: readonly [StyleId, ...StyleId[]]
}) {
  const system = useColorScheme()
  const [reducedMotion, setReducedMotion] = useState(true)
  useEffect(() => {
    let active = true, observed = false
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {observed = true; setReducedMotion(value)})
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {if (active && !observed) setReducedMotion(value)}, () => {})
    return () => {active = false; subscription?.remove()}
  }, [])
  const mode = usePreference<ThemeMode>(storage, 'appearance', 'Appearance', saved => saved === 'light' || saved === 'dark' || saved === 'system' ? saved : undefined, 'system')
  const style = usePreference<StyleId>(storage, 'style', 'Style', saved => available.find(id => id === saved), available[0])
  const theme = (mode.value === 'system' ? system : mode.value) === 'dark' ? 'dark' : 'light'
  const value = useMemo<Appearance & StyleSettings>(() => ({...resolveStyle(style.value, theme, Platform.OS === 'web' ? 'web' : 'native'), reducedMotion, mode: mode.value,
    styles: available, error: mode.error || style.error, setMode: mode.choose, setStyle: next => {
      if (!available.includes(next)) throw new Error('This style is not available in this client')
      style.choose(next)
    }}),
  [available, style.value, style.error, style.choose, mode.value, mode.error, mode.choose, theme, reducedMotion])
  const presented = usePresentedAppearance(value, onPresented)
  return <Settings.Provider value={value}><Context.Provider value={presented}>
    <ThemeStyles style={presented} />
    {mode.ready && style.ready ? children : null}
  </Context.Provider></Settings.Provider>
}

export function useStyle(): Appearance {
  const style = useContext(Context)
  if (!style) throw new Error('StyleProvider is required')
  return style
}

export function useStyleSettings(): StyleSettings {
  const settings = useContext(Settings)
  if (!settings) throw new Error('StyleProvider is required')
  return settings
}
