import {useLayoutEffect, useRef, useState, type ReactNode, type KeyboardEvent} from 'react'
import {Platform, Pressable, ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import type {IconName} from '../ui/glyphs.ts'
import {Controls} from '../ui/control-density.tsx'
import {useStyle} from '../ui/style.tsx'
import {useContainerLayout} from './layout'
import {CloseButton} from '../ui/close-button.tsx'
import {Button} from '../ui/button.tsx'
import type {MenuAction} from '../ui/action.ts'
import {ActionMenu} from './action-menu'

// A tab names one open view: a file, a site or a browser page. Its description
// is the longer name a pointer reveals, such as a path or an address.
export type TabItem = Readonly<{id: string; title: string; icon?: IconName; description?: string; closable?: boolean}>

type StripProps = {
  id: string
  label: string; tabs: readonly TabItem[]; selected: string | undefined; select(id: string): void; close?: ((id: string) => void) | undefined
  // What can be opened beside these tabs, such as an interface not open yet.
  available?: readonly MenuAction[]
  // What can be done with the tab in front, such as commenting on an area of it.
  actions?: readonly MenuAction[]
  // The owner's own controls: before the tabs, as a dock's toggle, and after everything, as a close.
  leading?: ReactNode; trailing?: ReactNode; disabled?: boolean
}

/** One compact strip of open views: the owner's leading controls, the tabs,
 * the actions of the tab in front, and one list of every open tab and of what
 * can be opened, as editors list their open files: a tab out of sight is never
 * out of reach, and nothing takes a screen of its own. Where the strip is
 * narrow, the actions join that list, so the tabs keep their room. The strip
 * lies over its content, or in a bar, as a dock's lies in the window's top edge. */
export function TabStrip({id, label, tabs, selected, select, close, available = [], actions = [], leading, trailing, disabled = false}: StripProps) {
  const {color, scaled, radius, font, selection, type, components} = useStyle()
  const controls = useRef(new Map<string, View>())
  // Manual activation keeps arrow navigation cheap for remote/editor views.
  const keyboard = (event: KeyboardEvent, tab: TabItem) => {
    if (disabled || event.altKey || event.metaKey || event.ctrlKey) return
    const index = tabs.indexOf(tab)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : undefined
    if (next !== undefined) {event.preventDefault(); controls.current.get(tabs[next]!.id)?.focus()}
    if (event.key === 'Delete' && tab.closable && close) {
      event.preventDefault()
      const neighbor = tabs[index + 1] ?? tabs[index - 1]
      close(tab.id)
      if (neighbor) controls.current.get(neighbor.id)?.focus()
    }
  }
  const strip = useRef<ScrollView>(null), places = useRef(new Map<string, {x: number; width: number}>())
  const [offset, setOffset] = useState(0)
  const [viewport, measureViewport] = useContainerLayout(strip), [{width: contentWidth}, measureContent] = useContainerLayout()
  const [{width}, layout] = useContainerLayout()
  const [space, measureSpace] = useContainerLayout()
  // Measure the space before adding scroll controls, so their own width cannot
  // keep them visible after the tabs fit again.
  const overflowing = tabs.length > 0 && space.width > 0 && contentWidth > space.width + 1
  const reveal = (id: string | undefined) => {
    const place = id === undefined ? undefined : places.current.get(id), {width} = viewport
    if (!place || !width) return
    if (place.x < offset) strip.current?.scrollTo({x: place.x, animated: false})
    else if (place.x + place.width > offset + width) strip.current?.scrollTo({x: place.x + place.width - width, animated: false})
  }
  // Selection and layout reveal the current tab. Scrolling alone never changes
  // selection or snaps the person back to it.
  useLayoutEffect(() => {reveal(selected)}, [selected, viewport.width, contentWidth])
  const scroll = (direction: number) => strip.current?.scrollTo({x: Math.max(0, Math.min(contentWidth - viewport.width,
    offset + direction * viewport.width * 0.8)), animated: false})
  // A dock opens 420 px wide and may narrow to 280: only near its narrowest do
  // the actions give their room to the tabs.
  const folded = width > 0 && width < scaled(320)
  const closable = tabs.filter(tab => tab.closable)
  const listed = [tabs.map(tab => ({label: tab.title, icon: tab.icon ?? 'document', selected: tab.id === selected, disabled, onPress: () => select(tab.id)})),
    folded ? actions : [], available, close && closable.length ? [{label: 'Close all tabs', icon: 'close' as const, disabled,
      onPress: () => {for (const tab of closable) close(tab.id)}}] : []].filter(group => group.length > 0)
  return <Controls density="toolbar"><View {...layout}
    style={{flexDirection: 'row', alignItems: 'center', gap: scaled(2), minHeight: scaled(36), paddingHorizontal: scaled(4)}}>
    {leading}
    <View {...measureSpace} style={{flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center'}}>
    {overflowing && <Button label="Scroll tabs left" icon="chevron-left" iconOnly disabled={offset <= 1} onPress={() => scroll(-1)} />}
    <ScrollView {...measureViewport} horizontal accessibilityRole="tablist" accessibilityLabel={label} showsHorizontalScrollIndicator scrollEventThrottle={16}
      onScroll={event => setOffset(event.nativeEvent.contentOffset.x)} style={{flex: 1, minWidth: 0}}>
      <View {...measureContent} style={{flexDirection: 'row', alignItems: 'center', gap: scaled(2)}}>
      {tabs.map(tab => {
        const active = tab.id === selected, ink = active ? selection === 'ink' ? color.ink : color.accent : undefined
        return <View key={tab.id} onLayout={event => {places.current.set(tab.id, {x: event.nativeEvent.layout.x, width: event.nativeEvent.layout.width}); if (active) reveal(tab.id)}}
          style={{flexDirection: 'row', alignItems: 'center', minHeight: scaled(28), borderRadius: radius(6), backgroundColor: active && selection === 'fill' ? color.accentSoft : 'transparent'}}>
          <Pressable ref={node => {if (node) controls.current.set(tab.id, node); else controls.current.delete(tab.id)}}
            nativeID={tabIdentity(id, tab.id).tab} aria-controls={tabIdentity(id, tab.id).panel}
            accessibilityRole="tab" accessibilityLabel={tab.title} aria-selected={active} accessibilityState={{selected: active, disabled}} disabled={disabled}
            tabIndex={active || selected === undefined && tab === tabs[0] ? 0 : -1}
            {...(Platform.OS === 'web' ? {onKeyDown: (event: KeyboardEvent) => keyboard(event, tab)} : {})}
            onFocus={() => reveal(tab.id)}
            onPress={() => select(tab.id)} {...(Platform.OS === 'web' && tab.description ? {title: tab.description} : {})}
            style={({pressed}) => ({flexDirection: 'row', alignItems: 'center', gap: scaled(5), minHeight: components.control.toolbar, paddingLeft: scaled(8), paddingRight: scaled(tab.closable && close ? 0 : 8),
              borderRadius: radius(6), backgroundColor: pressed && !active ? color.fill : 'transparent'})}>
            {tab.icon && <Icon name={tab.icon} size={14} color={ink ?? color.muted} />}
            <Text numberOfLines={1} style={{maxWidth: scaled(160), ...type.bodySmall, color: ink ?? color.secondary, fontWeight: active ? selection === 'ink' ? font.weight.bold : font.weight.semibold : font.weight.normal}}>{tab.title}</Text>
          </Pressable>
          {tab.closable && close && <CloseButton label={`Close ${tab.title}`} tabIndex={-1} disabled={disabled} onPress={() => close(tab.id)} />}
        </View>
      })}
      </View>
    </ScrollView>
    {overflowing && <Button label="Scroll tabs right" icon="chevron-right" iconOnly disabled={offset + viewport.width >= contentWidth - 1} onPress={() => scroll(1)} />}
    </View>
    {!folded && actions.map(action => <Button key={action.label} label={action.label} icon={action.icon} iconOnly {...action.selected === undefined ? {} : {selected: action.selected}}
      disabled={!!action.disabled || disabled} onPress={action.onPress} />)}
    {(tabs.length > 1 || listed.length > 1 || available.length > 0) && <ActionMenu label={`All ${label.toLowerCase()}`} title={label} trigger={null} groups={listed} />}
    {trailing}
  </View></Controls>
}

const tabIdentity = (group: string, id: string) => ({tab: `${group}-tab-${encodeURIComponent(id)}`, panel: `${group}-panel-${encodeURIComponent(id)}`})

// The enclosing ScreenStack owns retention and activity; this is the tab's
// accessibility relationship to its strip.
export function TabPanel({group, tab, children}: {group: string; tab: string; children: ReactNode}) {
  const ids = tabIdentity(group, tab)
  return <View nativeID={ids.panel} role="tabpanel" aria-labelledby={ids.tab} tabIndex={0}
    style={{flex: 1, minWidth: 0, minHeight: 0}}>{children}</View>
}

/** A tab strip over the content of the tab in front. An overlay, such as an
 * area selection, lies over the content. */
export function Tabs({overlay, children, ...strip}: StripProps & {overlay?: ReactNode; children: ReactNode}) {
  const {color, stroke} = useStyle()
  return <View style={{flex: 1, minHeight: 0}}>
    <View style={{borderBottomWidth: stroke(1), borderColor: color.border, backgroundColor: color.surface}}><TabStrip {...strip} /></View>
    <View style={{flex: 1, minHeight: 0}}>{children}{overlay}</View>
  </View>
}
