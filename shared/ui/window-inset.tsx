import {createContext, useContext, useMemo, type ReactNode} from 'react'
import {useStyle} from './style.tsx'

// How far the window's own chrome covers the top edge of this subtree: the
// translucent window bar. Work that may run under it (a conversation, the
// dock) reaches the window's edge and keeps its content clear by this much;
// anything else stays clear of it. The edge follows React Native's EdgeInsets.
export type WindowInsets = Readonly<{top: number}>
const WindowInset = createContext<WindowInsets>({top: 0})
export const useWindowInset = () => useContext(WindowInset)

// A subtree whose own chrome covers or clears the top edge replaces the
// enclosing one. The value keeps its identity while the edge stays, so a
// parent drawing again does not draw every reader again; a reader that
// reports to its parent while drawing would otherwise never settle.
export function WindowEdges({top, children}: {top: number; children: ReactNode}) {
  const value = useMemo(() => ({top}), [top])
  return <WindowInset.Provider value={value}>{children}</WindowInset.Provider>
}

// A style whose window bar floats leaves no band under it: a top-level surface
// lifts itself to the window's top edge by this much and keeps its content
// clear of the bar by as much. Under a gradient bar it stays below.
export function useBarLift(): number {
  const {top} = useWindowInset(), {windowBar} = useStyle()
  return windowBar === 'floating' ? top : 0
}
