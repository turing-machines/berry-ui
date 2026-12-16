import {useEffect, useRef, useState} from 'react'

// Start the preview once as the reader approaches it. Scrolling away preserves its camera or zoom.
export function usePreviewVisible<T extends HTMLElement>(immediate = false) {
  const ref = useRef<T>(null), [visible, setVisible] = useState(immediate)
  useEffect(() => {
    if (visible || !ref.current) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setVisible(true)
    }, {rootMargin: '200px'})
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [visible])
  return {ref, visible}
}
