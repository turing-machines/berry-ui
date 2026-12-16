import {useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref} from 'react'
import type {ScrollView, Text, View} from 'react-native'

export function useContainerLayout<T extends View | ScrollView | Text = View>(forwarded?: Ref<T>) {
  const ref = useRef<T>(null), [bounds, setBounds] = useState({left: 0, top: 0, width: 0, height: 0})
  useImperativeHandle(forwarded, () => ref.current!, [])
  const measure = useCallback(() => {
    const current = ref.current as View | ScrollView | Text | null
    const node = current && 'getNativeScrollRef' in current ? current.getNativeScrollRef() : current
    if (node && 'measureInWindow' in node) node.measureInWindow((left, top, width, height) => {
      if (width > 0) setBounds(current => current.left === left && current.top === top && current.width === width && current.height === height
        ? current : {left, top, width, height})
    })
  }, [])
  useLayoutEffect(measure)
  return [bounds, {ref, onLayout: measure}] as const
}
