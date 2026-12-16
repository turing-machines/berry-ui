import {createContext, useContext, useId, useLayoutEffect, useRef, type ReactNode, type Ref} from 'react'
import {Platform, Pressable, ScrollView, View, type LayoutChangeEvent} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import {useStyle} from '../ui/style.tsx'
import {Controls} from '../ui/control-density.tsx'
import {ActionMenu} from '../platform/action-menu'
import type {ActionMenuProps, MenuTrigger} from '../ui/contracts.ts'
import type {IconName} from '../ui/glyphs.ts'
import {useSelectedScroll} from '../react/scroll.ts'
import {SidePane} from '../ui/side-pane.tsx'
import {List} from '../ui/list.tsx'

// The rail manages the runtime; the sidebar navigates application work.
export const railWidth = 56, sidebarWidth = 248
// Glyphs of the sidebar's rows and section headers, and of the rail's places.
const rowGlyph = 18, railGlyph = 18
export type Attention = Readonly<{label: string}>

// One entry of the navigation, drawn as a row of the sidebar or a place of the
// rail. A long name ends in an ellipsis; the accessible name stays complete.
// The selected entry is filled and dark; the rest are grey. A dot says it has
// unread updates; its description says why.
export type NavigationEntry = Readonly<{
  id: string; title: string; label?: string; detail?: string | undefined
  glyph?: ((ink: string, size: number) => ReactNode) | undefined
  selected?: boolean; current?: boolean; disabled?: boolean; attention?: Attention | undefined; hint?: string | undefined
  menu?: Pick<ActionMenuProps, 'title' | 'groups'> | undefined
  open(): void
}>

// The unread dot: at a row's end, or on a place's glyph.
function Dot({id, attention, over}: {id: string; attention: Attention; over?: boolean}) {
  const {color, scaled, radius, stroke} = useStyle()
  return <View nativeID={id} testID="attention" role="img" aria-label={attention.label} style={{width: scaled(8), height: scaled(8), borderRadius: radius(4),
    backgroundColor: color.accent, ...over ? {position: 'absolute', top: scaled(2), right: scaled(4), borderWidth: stroke(1.5), borderColor: color.ground} : {}}} />
}

// Entries share their control: its name, state, selection and menu.
function useEntry(item: NavigationEntry, popup?: 'menu' | 'dialog') {
  const {color} = useStyle(), dot = useId(), activated = useContext(Activation)
  const {selected = false, current = selected} = item
  return {dot, selected, current, ink: current ? color.ink : color.secondary, open: () => {if (!popup) activated(); item.open()}}
}
function entryControl(item: NavigationEntry, dot: string, selected: boolean, current: boolean, trigger: MenuTrigger | undefined,
  {ref, popup, expanded, testID, onLayout}: {ref?: Ref<View> | undefined; popup?: 'menu' | 'dialog' | undefined; expanded?: boolean | undefined; testID?: string | undefined
    onLayout?: ((start: number, size: number) => void) | undefined}) {
  return {ref: trigger?.anchor ?? ref, testID, accessibilityRole: 'button' as const, accessibilityLabel: item.label ?? item.title, accessibilityHint: item.attention?.label ?? item.hint,
    accessibilityState: Platform.OS === 'web' ? undefined : {selected}, 'aria-expanded': trigger ? trigger.expanded : expanded,
    'aria-current': selected ? 'page' as const : current ? 'location' as const : undefined, 'aria-haspopup': item.menu ? 'menu' as const : popup,
    'aria-describedby': item.attention ? dot : undefined, disabled: item.disabled ?? false, onPress: item.open,
    ...(trigger && Platform.OS !== 'web' ? {onLongPress: trigger.open} : {}),
    ...(onLayout ? {onLayout: ({nativeEvent: {layout}}: LayoutChangeEvent) => onLayout(layout.y, layout.height)} : {})}
}
const withMenu = (item: NavigationEntry, control: (trigger?: MenuTrigger) => ReactNode) =>
  item.menu ? <ActionMenu label={`${item.title} menu`} {...item.menu} context trigger={control} /> : control()

// A row of the sidebar: a glyph, a name, and at its end what to notice — a
// state that matters, then a dot for unread updates.
export function SidebarItem({ref, item, popup, expanded, onLayout, testID}: {
  ref?: Ref<View> | undefined; item: NavigationEntry
  popup?: 'menu' | 'dialog'; expanded?: boolean
  onLayout?(start: number, size: number): void; testID?: string
}) {
  const {color, scaled, radius, font, type, selection, opacity, components: {control}} = useStyle()
  const {dot, selected, current, ink, open} = useEntry(item, popup)
  return withMenu(item, trigger => <Pressable {...entryControl({...item, open}, dot, selected, current, trigger, {ref, popup, expanded, testID, onLayout})}
      style={({pressed}) => ({minHeight: control.compact, paddingHorizontal: scaled(8), flexDirection: 'row', alignItems: 'center', gap: scaled(8),
        borderRadius: radius(6), opacity: item.disabled ? opacity.disabled : 1, backgroundColor: selected && selection === 'fill' || pressed ? color.fill : 'transparent'})}>
      {item.glyph && <View style={{width: scaled(rowGlyph), height: scaled(rowGlyph), alignItems: 'center', justifyContent: 'center'}}>{item.glyph(ink, rowGlyph)}</View>}
      <Text numberOfLines={1} style={{flex: 1, ...type.labelLarge, color: ink,
        fontWeight: selected && selection === 'ink' ? font.weight.bold : current || item.attention ? font.weight.semibold : font.weight.normal}}>{item.title}</Text>
      {!!item.detail && <Text numberOfLines={1} style={{flexShrink: 1, maxWidth: '45%', ...type.labelSmall, color: color.muted}}>{item.detail}</Text>}
      {item.attention && <Dot id={dot} attention={item.attention} />}
    </Pressable>)
}

// A place of the rail: its glyph in a tile, its short name beneath.
export function RailItem({ref, item, popup, expanded, testID}: {
  ref?: Ref<View> | undefined; item: NavigationEntry; popup?: 'menu' | 'dialog'; expanded?: boolean; testID?: string
}) {
  const {color, scaled, radius, font, type, selection} = useStyle()
  const {dot, selected, current, ink, open} = useEntry(item, popup)
  return withMenu(item, trigger => <Pressable {...entryControl({...item, open}, dot, selected, current, trigger, {ref, popup, expanded, testID})}
    style={{width: '100%', alignItems: 'center', gap: scaled(3), paddingVertical: scaled(2)}}>
    {({pressed}) => <>
      <View style={{width: scaled(32), height: scaled(28), alignItems: 'center', justifyContent: 'center', borderRadius: radius(8),
        backgroundColor: selected && selection === 'fill' || pressed ? color.fill : 'transparent'}}>
        {item.glyph?.(ink, railGlyph)}
        {item.attention && <Dot id={dot} attention={item.attention} over />}
      </View>
      {!!item.title && <Text numberOfLines={1} style={{maxWidth: '100%', ...type.labelSmall, fontSize: scaled(9), lineHeight: scaled(12), color: ink,
        fontWeight: selected ? font.weight.bold : font.weight.semibold}}>{item.title}</Text>}
    </>}
  </Pressable>)
}

// A named list of the sidebar under a header of its
// glyph, name and actions in the rows' own size. Its rows are each an item of
// one kind; it keeps its selected row in the sidebar's view.
export function SidebarSection({title, icon, item: kind, actions, items}: {
  title: string; icon: IconName; item: string; actions?: ReactNode; items: readonly NavigationEntry[]
}) {
  const {color, scaled, font, type} = useStyle(), reveal = useContext(Reveal)
  const offset = useRef({section: 0, list: 0}), rows = useRef(new Map<string, Readonly<{start: number; size: number}>>())
  const selectedRow = items.find(item => item.selected)?.id
  const show = () => {
    const row = selectedRow === undefined ? undefined : rows.current.get(selectedRow)
    if (row) reveal(offset.current.section + offset.current.list + row.start, row.size)
  }
  useLayoutEffect(show, [selectedRow])
  return <View testID={kind + '-navigation'} role="group" accessibilityLabel={title} style={{gap: scaled(2)}}
    onLayout={({nativeEvent: {layout}}) => {offset.current.section = layout.y; show()}}>
    <View style={{minHeight: scaled(30), flexDirection: 'row', alignItems: 'center', gap: scaled(8), paddingLeft: scaled(8)}}>
      <View style={{flex: 1, flexDirection: 'row', alignItems: 'center', gap: scaled(8), minHeight: scaled(30)}}>
        <View style={{width: scaled(rowGlyph), alignItems: 'center'}}><Icon name={icon} size={16} color={color.secondary} /></View>
        <Text accessibilityRole="header" style={{flex: 1, ...type.labelLarge, fontWeight: font.weight.semibold, color: color.secondary}}>{title}</Text>
      </View>
      <Controls density="toolbar"><View style={{flexDirection: 'row', alignItems: 'center'}}>{actions}</View></Controls>
    </View>
    <View testID={kind + '-list'} style={{gap: scaled(1)}} onLayout={({nativeEvent: {layout}}) => {offset.current.list = layout.y; show()}}>
      {items.map(item => <SidebarItem key={item.id} item={item} testID={kind + '-' + item.id}
        onLayout={(start, size) => {rows.current.set(item.id, {start, size}); if (item.id === selectedRow) show()}} />)}
    </View>
  </View>
}

const Reveal = createContext<(start: number, size: number) => void>(() => {})
const Activation = createContext<() => void>(() => {})

// Runtime controls occupy the rail; the external account has its own area at
// the foot. Application work occupies the sidebar below the runtime's name.
export function Navigation({mark, title, places, account, notifications, spaces, threads, expanded, activated, topInset}: {
  mark: ReactNode; title: ReactNode; places: ReactNode; account: ReactNode; notifications: ReactNode; spaces?: ReactNode; threads: ReactNode; expanded: boolean; activated(): void; topInset: number
}) {
  const {color, scaled, stroke} = useStyle(), scroll = useSelectedScroll(), row = Math.max(topInset, scaled(48))
  return <Activation.Provider value={activated}><View testID="sidebar" role="navigation" accessibilityLabel="Main navigation" style={{flex: 1, minHeight: 0, flexDirection: 'row'}}>
    <View testID="sidebar-controls" style={{width: scaled(railWidth), alignItems: 'center', gap: scaled(10), paddingTop: row, paddingBottom: scaled(12),
      backgroundColor: color.ground, borderRightWidth: stroke(), borderColor: color.border}}>
      {mark}
      {places}
      <View style={{flexGrow: 1}} />
      {account}
    </View>
    <SidePane side="left" visible={expanded} docked width={scaled(sidebarWidth)}>
    <View style={{flex: 1, minHeight: 0, backgroundColor: color.panel, borderRightWidth: stroke(), borderColor: color.border}}>
      <View style={{height: row, flexDirection: 'row', alignItems: 'center', gap: scaled(4), paddingLeft: scaled(16), paddingRight: scaled(8)}}>
        <View accessibilityRole="header" style={{flex: 1, minWidth: 0, alignItems: 'flex-start'}}>{title}</View>
        {notifications}
      </View>
      <ScrollView {...scroll.scroll} testID="sidebar-sections" style={{flex: 1, minHeight: 0}} contentContainerStyle={{paddingHorizontal: scaled(8), paddingBottom: scaled(12)}}>
        <Reveal.Provider value={scroll.reveal}><List gap={8}>
          {spaces}
          <View style={{gap: scaled(2)}}>{threads}</View>
        </List></Reveal.Provider>
      </ScrollView>
    </View>
    </SidePane>
  </View></Activation.Provider>
}
