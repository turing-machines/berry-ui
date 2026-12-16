import type {Storage} from '../storage.ts'
import {useCallback, useEffect, useState, type ReactNode} from 'react'
import {View} from 'react-native'
import {Text} from './text.tsx'

import {Splitter} from '../platform/splitter'
import {useStyle} from './style.tsx'
import {usePreference} from './preference.ts'
import {WindowEdges, useBarLift, useWindowInset} from './window-inset.tsx'
import {CloseButton} from './close-button.tsx'
import {useContainerLayout} from '../platform/layout'
import {usePresentationReady} from './presentation.tsx'
import {SidePane} from './side-pane.tsx'

// A pane resized by a Splitter keeps the size it was dragged to. The size is
// stored once a drag settles, never on every pointer move.
// A pane's width is the device's choice. A drag shows each width at once and
// keeps the one it ends on; a width set without a drag is kept at once.
export function usePaneSize(storage: Storage | undefined, key: string, min: number) {
  const saved = usePreference<number | undefined>(storage, key, 'Pane width', text => Number.isFinite(Number(text)) && Number(text) >= min ? Number(text) : undefined, undefined)
  const [live, setLive] = useState<number>(), [resizing, setResizing] = useState(false)
  const {choose} = saved
  useEffect(() => {
    if (resizing || live === undefined) return
    choose(live); setLive(undefined)
  }, [resizing, live, choose])
  const setSize = useCallback((next: number) => {if (resizing) setLive(next); else choose(next)}, [resizing, choose])
  return {size: live ?? saved.value, setSize, resizing, setResizing, ready: saved.ready}
}

// The frame owns presentation geometry only. Closing a view, stopping work and
// selecting an auxiliary panel remain explicit actions of its caller. An
// auxiliary that is a pane of its own (a WindowPane) reaches the window's top
// edge on the main work's ground; any other starts below the window bar.
export function WorkArea({title, status, problem = false, actions, close, auxiliary, auxiliaryVisible = true, pane = false, wide = false, storage, children, header = true}: {
  title: string; status?: string | undefined; problem?: boolean; actions?: ReactNode; close?: (() => void) | undefined
  auxiliary?: ((resizing: boolean, docked: boolean) => ReactNode) | undefined; auxiliaryVisible?: boolean; pane?: boolean; wide?: boolean; storage?: Storage; children: ReactNode; header?: boolean
}) {
  const {color, scaled, font, type, stroke} = useStyle(), {top: under} = useWindowInset(), barLift = useBarLift()
  const [{width}, layout] = useContainerLayout()
  const dock = usePaneSize(storage, 'dock-width', 280), resizing = dock.resizing
  // Closing changes placement, not the retained pane's geometry. Its last
  // selected frame remains until another auxiliary is actually shown.
  const [frame, setFrame] = useState({wide, pane})
  if (auxiliaryVisible && (frame.wide !== wide || frame.pane !== pane)) setFrame({wide, pane})
  const ready = !auxiliary || dock.ready
  usePresentationReady(ready)
  const maximum = Math.max(280, width - 8 - 320)
  const size = Math.max(280, Math.min(maximum, dock.size ?? (frame.wide ? width * 0.55 : 420)))
  const docked = width >= 832
  // A work area with its own header lifts it under a floating window bar.
  const lift = header ? barLift : 0
  return <View style={{flex: 1, minWidth: 0, minHeight: 0, marginTop: -lift, backgroundColor: color.ground, opacity: ready ? 1 : 0}}>
    {header && <View nativeID="workspace-header" style={{minHeight: scaled(52) + lift, paddingHorizontal: scaled(12), paddingTop: scaled(2) + lift, paddingBottom: scaled(2),
      flexDirection: 'row', alignItems: 'center', gap: scaled(8), borderBottomWidth: stroke(1), borderColor: color.border, backgroundColor: color.panel}}>
      <View style={{flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: scaled(10)}}>
        <Text accessibilityRole="header" numberOfLines={1} style={{flexShrink: 1, ...type.bodyLarge, fontWeight: font.weight.semibold, color: color.ink}}>{title}</Text>
        {!!status && <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{flexShrink: 1, ...type.bodySmall, color: problem ? color.danger : color.secondary}}>{status}</Text>}
      </View>
      <View style={{flexDirection: 'row', gap: scaled(4), alignItems: 'center'}}>
        {actions}
        {close && <CloseButton label="Close view" onPress={close} />}
      </View>
    </View>}
    <View {...layout} style={{flex: 1, minHeight: 0, flexDirection: 'row'}}>
      {/* Below its own header, a work area is clear of the window bar. */}
      <View nativeID="workspace-main" style={{flex: 1, minWidth: 0, minHeight: 0}}><WindowEdges top={header ? 0 : under}>{children}</WindowEdges></View>
      {auxiliary && <>
        {/* Beside a pane with a bar of its own the window bar ends at the
            pane, so the splitter reaches the top edge with it, and the
            bottom edge with the dock. */}
        {docked && auxiliaryVisible && <View style={{flexDirection: 'row', marginTop: frame.pane ? -under : 0}}><Splitter value={size} min={280} max={maximum} onChange={dock.setSize} onDrag={dock.setResizing}
          label="Resize dock" controls="workspace-dock" pane="after" /></View>}
        {/* Pointer capture owns DOM dragging. Toggling iframe hit testing here
            can strand a Windows wheel gesture outside the embedded document.
            Native browser guests manage their own visibility via resizing. */}
        {/* The dock reaches the window's top and bottom edges, as the
            conversation does: a panel that is not a pane of its own starts
            below the window bar. */}
        <SidePane side="right" visible={auxiliaryVisible} docked={docked} width={size} top={header ? 0 : -under}>
          <View nativeID="workspace-dock" style={{flex: 1, minHeight: 0,
            backgroundColor: frame.pane ? color.ground : color.surface, paddingTop: header || frame.pane ? 0 : under,
            ...docked ? {borderLeftWidth: stroke(1), borderColor: color.border} : {}}}>
            <View style={{flex: 1, minHeight: 0}}><WindowEdges top={0}>{auxiliary(resizing, docked)}</WindowEdges></View>
          </View>
        </SidePane>
      </>}
    </View>
  </View>
}
