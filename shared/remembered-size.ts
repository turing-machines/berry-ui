import {useCallback, useState} from 'react'

// Content whose size is known only once it loads (a UI surface's or a
// diagram's height, a picture's aspect) remembers the size it last reported,
// as CSS Box Sizing 4 gives an element its "last remembered size". Mounting
// it again, as a conversation pages its window or reopens, starts at that
// size, so the feed keeps its length instead of growing and shrinking under
// the reader. Bounded: the oldest sizes go first.
const sizes = new Map<string, number>(), limit = 1024

export function useRememberedSize(key: string, initial: number): readonly [number, (size: number) => void] {
  const [size, setSize] = useState(() => ({key, value: sizes.get(key) ?? initial}))
  const report = useCallback((value: number) => {
    sizes.delete(key)
    sizes.set(key, value)
    if (sizes.size > limit) sizes.delete(sizes.keys().next().value!)
    setSize(previous => previous.key === key && previous.value === value ? previous : {key, value})
  }, [key])
  return [size.key === key ? size.value : sizes.get(key) ?? initial, report] as const
}
