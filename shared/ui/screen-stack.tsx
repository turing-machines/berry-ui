import {useImperativeHandle, useRef, useState, type ReactNode, type Ref} from 'react'
import {View} from 'react-native'
import {Screen} from './screen.tsx'
import {Presentation, PresentationSlot} from './presentation.tsx'

type Pane = {id: string; render(active: boolean): ReactNode}
type RetainedPane = {pane: Pane; used: number}
export type ScreenStackHandle = {element(id: string): unknown}

// Navigation owns selection. The stack owns renderer retention: open screens
// stay mounted, and consumers can retain a bounded number of recently closed
// views. Retention never makes a closed view active or opens it in navigation.
export function ScreenStack({ref, selected, opened, pending, onReady, active = true, retainClosed = 0}: {ref?: Ref<ScreenStackHandle>; selected: Pane | Pick<Pane, 'id'> | undefined; opened: readonly string[]; pending?: ReactNode; onReady?: (id: string, durationMs: number) => void; active?: boolean; retainClosed?: number}) {
  const elements = useRef(new Map<string, unknown>())
  useImperativeHandle(ref, () => ({element: id => elements.current.get(id)}), [])
  const visits = useRef(0), [held, setHeld] = useState<ReadonlyMap<string, RetainedPane>>(new Map())
  const closed = new Set([...held].filter(([id]) => id !== selected?.id && !opened.includes(id)).sort((a, b) => b[1].used - a[1].used)
    .slice(0, retainClosed).map(([id]) => id))
  // Selection itself retains its screen, including startup before navigation
  // has opened it. Evicting that pane here alternated add/remove every render.
  const panes = new Map([...held].filter(([id]) => id === selected?.id || opened.includes(id) || closed.has(id)))
  if (selected && 'render' in selected && held.get(selected.id)?.pane !== selected)
    panes.set(selected.id, {pane: selected, used: ++visits.current})
  // Reconcile before children render, not in an Effect after a painted switch.
  if (panes.size !== held.size || [...panes].some(([id, pane]) => held.get(id) !== pane)) setHeld(panes)
  return <View style={{flex: 1, minWidth: 0, minHeight: 0}}>{[...panes].map(([id, {pane}]) => <Screen key={id}
    element={node => {if (node) elements.current.set(id, node); else elements.current.delete(id)}} active={active && id === selected?.id}>
    {active => <Presentation onReady={durationMs => onReady?.(id, durationMs)}>{ready => <PresentationSlot ready={ready} previous={active ? pending : undefined} viewport>
      {pane.render(active)}
    </PresentationSlot>}</Presentation>}
  </Screen>)}{(!selected || !panes.has(selected.id)) && pending}</View>
}
