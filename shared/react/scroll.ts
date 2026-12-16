import { useRef } from 'react'
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native'

// The sidebar keeps its selected row in view without moving an already
// visible selection. The row's box is in the scroll's content coordinates.
export function useSelectedScroll() {
  const ref = useRef<ScrollView>(null), viewport = useRef(0), offset = useRef(0)
  const wanted = useRef<Readonly<{start: number; size: number}> | undefined>(undefined)
  const reveal = () => {
    const row = wanted.current
    if (!row || !viewport.current) return
    const next = row.start < offset.current ? row.start : row.start + row.size > offset.current + viewport.current
      ? row.start + row.size - viewport.current : offset.current
    if (next !== offset.current) ref.current?.scrollTo({y: next, animated: false})
  }
  return {reveal(start: number, size: number) {wanted.current = {start, size}; reveal()},
    scroll: {ref, onLayout: ({nativeEvent: {layout}}: LayoutChangeEvent) => {viewport.current = layout.height; reveal()},
      onScroll: ({nativeEvent: {contentOffset}}: NativeSyntheticEvent<NativeScrollEvent>) => {offset.current = contentOffset.y},
      scrollEventThrottle: 16}}
}
