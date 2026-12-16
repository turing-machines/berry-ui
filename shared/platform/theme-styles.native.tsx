import type {ThemeStylesProps, AppearanceObserver} from '../ui/contracts.ts'

// Native scroll indicators are drawn by the operating system, not CSS.
export function ThemeStyles(_props: ThemeStylesProps) { return null }

export function usePresentedAppearance<T>(value: T, _onPresented?: AppearanceObserver): T {return value}
