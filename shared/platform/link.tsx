import {useEffect, useRef, useState, type ReactNode} from 'react'
import {linkHref} from '../links.ts'
import {useLinkDestination} from '../react/links.ts'
import {useStyle} from '../ui/style.tsx'
import {Preview, usePreviewController} from './preview'

// Ordinary anchors are a consumer of Preview, just like explicit Link controls.
export function LinkAnchors() {
  const controller = usePreviewController(), resolve = useLinkDestination(), latest = useRef({controller, resolve})
  latest.current = {controller, resolve}
  useEffect(() => {
    const anchor = (event: Event) => event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]:not([data-berry-link])') : null
    const over = (event: PointerEvent | FocusEvent) => {
      const node = anchor(event)
      if (!node || event instanceof PointerEvent && event.pointerType === 'touch') return
      const target = latest.current.resolve(node.getAttribute('href')!)
      if (target) latest.current.controller?.enter(target, node)
    }
    const out = (event: PointerEvent | FocusEvent) => {
      const node = anchor(event)
      if (node && !(event.relatedTarget instanceof Node && node.contains(event.relatedTarget))) latest.current.controller?.leave(node)
    }
    const activate = (event: Event) => {const node = anchor(event); if (node) latest.current.controller?.activate(node)}
    document.addEventListener('pointerover', over); document.addEventListener('pointerout', out)
    document.addEventListener('focusin', over); document.addEventListener('focusout', out)
    document.addEventListener('pointerdown', activate, true); document.addEventListener('click', activate, true)
    document.addEventListener('contextmenu', activate, true)
    return () => {
      document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', out)
      document.removeEventListener('focusin', over); document.removeEventListener('focusout', out)
      document.removeEventListener('pointerdown', activate, true); document.removeEventListener('click', activate, true)
      document.removeEventListener('contextmenu', activate, true)
    }
  }, [])
  return null
}

export function Link({href, auto = false, children}: {href: string; auto?: boolean; children: ReactNode}) {
  const resolve = useLinkDestination(), {color} = useStyle(), [error, setError] = useState('')
  const safe = linkHref(href), target = safe ? resolve(safe) : undefined
  if (!safe) return <span>{children}</span>
  return <Preview target={target}><a href={safe} data-berry-link="" style={{color: color.accent}} onClick={event => {
    event.preventDefault(); setError('')
    try {
      if (!target) throw new Error('This link is unavailable in the current view.')
      void Promise.resolve(target.open()).catch(cause => setError(cause instanceof Error ? cause.message : 'The link could not be opened.'))
    } catch (cause) {setError(cause instanceof Error ? cause.message : 'The link could not be opened.')}
  }}>{auto && target ? target.title : children}</a>{error && <span role="alert" style={{color: color.danger}}> {error}</span>}</Preview>
}
