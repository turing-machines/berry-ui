import {useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref} from 'react'
import type {ScrollView, Text, View} from 'react-native'
import {useScreenActive} from '../ui/screen-activity.ts'

// A layout decision must use the mounted container before its first paint.
// RN Web's deferred onLayout otherwise paints the compact layout first.
export function useContainerLayout<T extends View | ScrollView | Text = View>(forwarded?: Ref<T>) {
  const ref = useRef<T>(null), [bounds, setBounds] = useState({left: 0, top: 0, width: 0, height: 0}), active = useScreenActive()
  useImperativeHandle(forwarded, () => ref.current!, [])
  const measure = useCallback(() => {
    const current = ref.current
    const node = (current && 'getScrollableNode' in current ? current.getScrollableNode() : current) as HTMLElement | null
    // A preview can scale its viewport. Layout uses untransformed CSS pixels.
    if (!node || !node.offsetWidth) return
    const {left, top} = node.getBoundingClientRect(), width = node.offsetWidth, height = node.offsetHeight
    setBounds(current => current.left === left && current.top === top && current.width === width && current.height === height
      ? current : {left, top, width, height})
  }, [])
  // A parent's first layout can change its gutters in this same commit.
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    const current = ref.current
    const node = (current && 'getScrollableNode' in current ? current.getScrollableNode() : current) as HTMLElement | null
    if (!node) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [active, measure])
  return [bounds, {ref}] as const
}
