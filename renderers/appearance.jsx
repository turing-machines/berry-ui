import React, {useLayoutEffect, useState} from 'react'
import {AppearanceProvider} from '../shared/ui/style.tsx'
import {defaultStyle, isStyleId, resolveStyle} from '../shared/ui/styles.ts'

const appearance = () => {
  const root = document.documentElement
  return {...resolveStyle(isStyleId(root.dataset.style) ? root.dataset.style : defaultStyle,
    root.classList.contains('dark') ? 'dark' : 'light', 'web'), reducedMotion: root.dataset.reducedMotion !== 'false'}
}

// Every installed document uses the same client components and appearance.
export function DocumentAppearance({children}) {
  const [style, setStyle] = useState(appearance)
  useLayoutEffect(() => {
    const observer = new MutationObserver(() => setStyle(appearance()))
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-style', 'data-reduced-motion']})
    return () => observer.disconnect()
  }, [])
  return <AppearanceProvider value={style}>{children}</AppearanceProvider>
}
