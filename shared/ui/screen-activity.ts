import {createContext, createElement, useContext, type ReactNode} from 'react'

const Activity = createContext(true)
export const useScreenActive = () => useContext(Activity)
export type ScreenContent = ReactNode | ((active: boolean) => ReactNode)

// Activity is independent of any renderer. A retained child cannot activate
// itself under a hidden parent, including through a portal.
export function ScreenActivity({active, children}: {active: boolean; children: ScreenContent}) {
  const shown = useScreenActive() && active
  return createElement(Activity.Provider, {value: shown}, typeof children === 'function' ? children(shown) : children)
}
