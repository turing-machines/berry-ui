import {createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {View} from 'react-native'

type Report = (owner: object, pending: boolean) => void
const Readiness = createContext<Report | undefined>(undefined)

// Keep the last complete content while its replacement lays out in the same slot.
export function PresentationSlot({previous, ready, children, viewport = false}: {previous?: ReactNode; ready: boolean; children: ReactNode; viewport?: boolean}) {
  const size = {width: '100%' as const, minWidth: 0, minHeight: 0, ...(viewport ? {flex: 1} : {})}
  return <View style={size}>
    {!ready && previous}
    <View {...{inert: !ready}} aria-hidden={!ready} pointerEvents={ready ? 'auto' : 'none'} style={{...size,
      ...ready ? {} : {position: 'absolute', top: 0, left: 0, opacity: 0, ...(viewport ? {bottom: 0} : {})}}}>{children}</View>
  </View>
}

// Renderers own readiness. A presentation commits their first complete frame
// together; background updates never withdraw an already revealed view.
export function Presentation({children, onReady}: {children(ready: boolean): ReactNode; onReady?: ((durationMs: number) => void) | undefined}) {
  const pending = useRef(new Set<object>()), committed = useRef(false)
  const started = useRef(performance.now()), notified = useRef(false)
  const [ready, setReady] = useState(false)
  usePresentationReady(ready)
  useLayoutEffect(() => {if (ready && onReady && !notified.current) {
    notified.current = true
    onReady(performance.now() - started.current)
  }}, [ready, onReady])
  const report = useCallback<Report>((owner, waiting) => {
    if (waiting) pending.current.add(owner)
    else pending.current.delete(owner)
    // Cleanup and replacement renderers register within the same commit.
    // Inspect that completed commit, never the temporary empty set between them.
    queueMicrotask(() => {if (committed.current && !pending.current.size) setReady(true)})
  }, [])
  useLayoutEffect(() => {
    committed.current = true
    queueMicrotask(() => {if (committed.current && !pending.current.size) setReady(true)})
    return () => {committed.current = false}
  }, [])
  return <Readiness.Provider value={report}>{children(ready)}</Readiness.Provider>
}

export function usePresentationReady(ready: boolean) {
  const report = useContext(Readiness), owner = useRef({}).current
  useLayoutEffect(() => {
    report?.(owner, !ready)
    return () => report?.(owner, false)
  }, [report, owner, ready])
}
