import type {CardVariant, ResolvedStyle} from './styles.ts'
import type {ReactNode, Ref} from 'react'
import type {TextInputProps, TextProps, View, StyleProp, ViewStyle} from 'react-native'
import type {IconName} from './glyphs.ts'
import type {MenuAction} from './action.ts'

// Presentation values and callbacks only. Platform implementations provide
// interaction/focus behavior; feature owners decide what an action does.
// The platform receives effective activity, already scoped by ScreenActivity.
export type ScreenViewProps = Readonly<{active: boolean; children: ReactNode; element?: ((node: unknown | null) => void) | undefined}>
export type CodeProps = Readonly<{
  text: string; language?: string; title?: string; source?: string; caption?: boolean
  embedded?: boolean; fill?: boolean; fit?: boolean
  line?: number | undefined; endLine?: number | undefined; firstLine?: number; navigation?: number | undefined
}>
export type CardProps = Readonly<{
  children: ReactNode; ref?: Ref<View>; testID?: string | undefined; selected?: boolean; grow?: boolean; framed?: boolean
  variant?: CardVariant; padding?: number; gap?: number
  style?: StyleProp<ViewStyle>
  onPress?: () => void; accessibilityLabel?: string; disabled?: boolean
}>
export type ButtonProps = {
  ref?: Ref<View> | undefined
  label: string
  accessibilityLabel?: string
  onPress(): void
  disabled?: boolean
  icon?: IconName
  primary?: boolean
  quiet?: boolean
  iconOnly?: boolean
  tabIndex?: 0 | -1
  selected?: boolean
  popup?: 'menu' | 'dialog'
  expanded?: boolean
  // Unread updates behind the control: a dot on it, described by this text.
  attention?: string | undefined
}
// An owner's own control, such as a sidebar row, opens the menu and anchors it.
export type MenuTrigger = Readonly<{anchor: Ref<View>; expanded: boolean; open(): void}>
// A menu opens from what it belongs to: a name in the menu's own button, or
// the owner's control. Its header says whose options these are.
export type ActionMenuProps = Readonly<{label: string; title: string; groups: readonly (readonly MenuAction[])[]; header?: ReactNode
  context?: boolean
  trigger: ReactNode | ((menu: MenuTrigger) => ReactNode)}>
export type CheckboxProps = {label: string; accessibilityLabel: string; checked: boolean; disabled: boolean; change(): void}
export type DialogProps = {title: string; close(): void; children: ReactNode; actions?: ReactNode; footer?: ReactNode; wide?: boolean; maxWidth?: number}
// A splitter sizes one pane, which lies before or after it, and names that pane.
export type SplitterProps = {value: number; min: number; max: number; onChange(value: number): void; onDrag(active: boolean): void
  label: string; controls: string; pane: 'before' | 'after'}
// A window's own menu is its title, opening what the window shows. A bar may
// show a strip in place of its title, as a dock shows its tabs.
export type WindowBarProps = {title: string; status?: string | undefined; problem?: boolean | undefined; actions?: ReactNode
  menu?: Omit<ActionMenuProps, 'trigger'> | undefined; strip?: ReactNode}
// A pane beside the main work has a bar of its own, as the window has: it names
// what the pane shows with its icon, and goes back or closes. Its place in the
// window keeps its controls clear of the system's window buttons.
export type BarControl = Readonly<{label: string; onPress(): void}>
// The shell owns the bar's inset and the control that reveals its navigation.
export type WindowNavigation = Readonly<{start: number; control: BarControl & Readonly<{attention: boolean}>}>
export type PaneBarProps = WindowBarProps & {icon?: ReactNode; back?: BarControl | undefined; close?: BarControl | undefined
  place: Readonly<{left: number; width: number}> | undefined}
export type ThemeStylesProps = {style: ResolvedStyle}
export type TextFieldProps = Omit<TextInputProps, 'accessibilityLabel'> & (
  {label: string; accessibilityLabel?: string} | {accessibilityLabel: string; label?: string}
) & {
  description?: string | undefined
  error?: string | undefined
  leading?: ReactNode
  trailing?: ReactNode
  actions?: ReactNode
  fieldWidth?: 'short' | 'standard' | 'wide' | 'full'
}
export type NoticeProps = Omit<TextProps, 'role' | 'accessibilityRole' | 'accessibilityLiveRegion'> & {
  severity?: 'error' | 'warning' | 'success' | 'info'
} & ({
  variant?: 'inline'
  showAt?: never
  actions?: never
  reference?: never
} | {
  variant: 'banner'
  showAt?: number | undefined
  actions?: ReactNode
  reference?: string | undefined
})

export type ChoicesProps = {
  label: string; options: readonly {id:string;label:string;description?:string}[]; selected: readonly string[]
  multiple?: boolean; disabled: boolean; change(id:string):void
}

export type SelectProps = {
  label: string; value: string; disabled?: boolean; change(value: string): void
  options: readonly {value: string; name: string; group?: string; description?: string}[]
}
export type AppearanceObserver = (phase: string, durationMs: number, error?: unknown) => void
