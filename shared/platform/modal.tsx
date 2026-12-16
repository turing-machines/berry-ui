import {useEffect, useLayoutEffect, useRef} from 'react'
import type {View} from 'react-native'
import type {DialogProps} from '../ui/contracts.ts'
import {useStyle} from '../ui/style.tsx'
import {useScreenActive} from '../ui/screen-activity.ts'
import {useWindowInset} from '../ui/window-inset.tsx'
import {styleVariables, viewerBackdrop} from '../ui/styles.ts'

// A docked presentation has no modal focus scope. Do not steal Escape from a
// dialog opened above it; the active modal retains its native cancel behavior.
export function useDismiss(close: () => void, enabled: boolean) {
  enabled = useScreenActive() && enabled
  const ref = useRef<View>(null)
  useEffect(() => {if (enabled) ref.current?.focus()}, [enabled])
  useEffect(() => {
    if (!enabled) return
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        event.preventDefault(); close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close, enabled])
  return ref
}

// One top-layer owner for focus, Escape, backdrop dismissal and native chrome.
// A modal at the window's start edge is a navigation drawer over the work.
export function Modal({title, close, children, wide, maxWidth, fullscreen, edge}: DialogProps & {fullscreen?: boolean; edge?: 'start'}) {
  const style = useStyle(), {color, radius, stroke, theme} = style, ref = useRef<HTMLDialogElement>(null)
  const active = useScreenActive()
  useLayoutEffect(() => {
    if (!active) return
    const dialog = ref.current!, previous = document.activeElement
    dialog.showModal()
    // React focuses inputs while a dialog is still hidden. Honor the same
    // input intent once the browser has admitted the modal to its top layer.
    dialog.querySelector<HTMLElement>('[data-autofocus="true"]')?.focus({preventScroll: true})
    if (fullscreen) dialog.querySelector<HTMLElement>('[data-modal-content]')?.focus({preventScroll: true})
    window.dispatchEvent(new Event('berry:dialog'))
    return () => {
      dialog.close()
      window.dispatchEvent(new Event('berry:dialog'))
      if (previous instanceof HTMLElement && previous.checkVisibility({visibilityProperty: true}) && !previous.closest('[inert]')) previous.focus({preventScroll: true})
    }
  }, [active, fullscreen])
  const {top} = useWindowInset()
  return <dialog ref={ref} aria-label={title} onCancel={event => {event.preventDefault(); event.stopPropagation(); close()}}
    style={{...styleVariables(style), padding: 0, border: fullscreen ? 0 : edge ? 0 : `${stroke(1)}px solid ${color.border}`, borderRadius: fullscreen || edge ? 0 : radius(20),
      width: fullscreen ? '100vw' : edge ? 'min(320px, calc(100vw - 56px))' : `min(${maxWidth ?? (wide ? 1100 : 520)}px, calc(100vw - 32px))`,
      height: fullscreen || edge ? '100dvh' : undefined,
      maxWidth: 'none', maxHeight: fullscreen || edge ? 'none' : `min(720px, calc(100dvh - ${top + 48}px))`,
      color: color.ink, colorScheme: theme, background: fullscreen ? viewerBackdrop : edge ? color.ground : color.surface, overflow: 'hidden',
      ...(fullscreen ? {inset: 0, margin: 0} : edge ? {inset: '0 auto 0 0', margin: 0, borderRight: `${stroke(1)}px solid ${color.border}`}
        : top ? {top, bottom: 0} : {})}}
    onClick={event => {if (event.target === event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
    }}}>
    <div data-modal-content tabIndex={fullscreen ? -1 : undefined} style={{display: 'flex', flexDirection: 'column', minHeight: 0, height: fullscreen || edge ? '100%' : undefined, maxHeight: 'inherit'}}>{children}</div>
  </dialog>
}
