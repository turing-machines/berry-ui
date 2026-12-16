import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import type {PreviewTarget, PreviewOptions, PreviewProps} from '../preview.ts'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {ScreenActivity} from '../ui/screen-activity.ts'
import {fields} from './selection-source.ts'
import {Presentation, usePresentationReady} from '../ui/presentation.tsx'
import {positionPopover} from './popover.ts'

type Entry = {target: PreviewTarget; anchor: HTMLElement; lifetime: AbortController; failed?: boolean; error?: string}
type Controller = {enter(target: PreviewTarget, anchor: HTMLElement): void; update(target: PreviewTarget | undefined, anchor: HTMLElement | null): void
  activate(anchor: HTMLElement): void; leave(anchor: HTMLElement): void; keep(anchor: HTMLElement): void; close(): void}
const Previews = createContext<Controller | undefined>(undefined)
export const usePreviewController = () => useContext(Previews)

function PreviewViewport({options, children}: {options: PreviewOptions | undefined; children: ReactNode}) {
  const host = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0)
  const viewport = options?.viewport
  usePresentationReady(!viewport || width > 0)
  useLayoutEffect(() => {
    const node = host.current
    if (!node || !viewport) return
    const measure = () => {if (node.clientWidth > 0) setWidth(node.clientWidth)}
    const resize = new ResizeObserver(measure)
    measure(); resize.observe(node)
    return () => resize.disconnect()
  }, [viewport?.width, viewport?.height])
  useEffect(() => {
    const node = host.current
    if (!node || options?.scroll !== false) return
    const prevent = (event: WheelEvent | TouchEvent) => event.preventDefault()
    node.addEventListener('wheel', prevent, {passive: false})
    node.addEventListener('touchmove', prevent, {passive: false})
    return () => {node.removeEventListener('wheel', prevent); node.removeEventListener('touchmove', prevent)}
  }, [options?.scroll])
  const scale = viewport ? Math.min(width / viewport.width, (options?.height ?? 320) / viewport.height) : 1
  return <div ref={host} data-testid="preview-viewport" style={{position: 'relative', width: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: 1,
    height: viewport ? viewport.height * scale : undefined, overflow: viewport || options?.scroll === false ? 'hidden' : undefined}}>
    <div inert={options?.interactive === false} style={{display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: viewport ? 0 : 1,
      pointerEvents: options?.interactive === false ? 'none' : undefined,
      ...viewport ? {width: viewport.width, height: viewport.height, transform: `scale(${scale})`, transformOrigin: 'top left'} : {}}}>{children}</div>
  </div>
}

/** One bounded set of visited previews per authority. Only completed views
 * survive dismissal; unfinished renderers release their work and deadlines. */
export function PreviewProvider({children, scope}: {children: ReactNode; scope: unknown}) {
  const [address, setAddress] = useState<string>()
  const [retained, setRetained] = useState<ReadonlyMap<string, Entry>>(new Map())
  const preview = address === undefined ? undefined : retained.get(address)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), pending = useRef<Entry | undefined>(undefined)
  const phase = useRef<'open' | 'close'>('open')
  const activated = useRef<HTMLElement | undefined>(undefined)
  const panel = useRef<HTMLDivElement>(null)
  const clear = () => {clearTimeout(timer.current); timer.current = undefined}
  const close = () => {clear(); pending.current?.lifetime.abort(); preview?.lifetime.abort(); pending.current = undefined; setAddress(undefined)}
  const show = (next: Entry) => {
    setRetained(current => {
      const entries = new Map(current)
      entries.delete(next.target.address); entries.set(next.target.address, next)
      while (entries.size > 8) entries.delete(entries.keys().next().value!)
      return entries
    })
  }
  useLayoutEffect(() => {close(); setRetained(new Map())}, [scope])
  const controller: Controller = {
    enter: (target, anchor) => {
      if (activated.current === anchor) return
      if (preview?.anchor === anchor) {if (pending.current?.lifetime !== preview.lifetime) pending.current?.lifetime.abort(); pending.current = preview; clear(); return}
      if (pending.current?.anchor === anchor && phase.current === 'open') return
      clear()
      if (pending.current?.lifetime !== preview?.lifetime) pending.current?.lifetime.abort()
      const lifetime = new AbortController()
      const next = {target, anchor, lifetime}
      pending.current = next
      phase.current = 'open'
      // Crossing a neighbouring link on the way to the panel is not intent
      // to replace it. Keep the current content until the next link settles.
      timer.current = setTimeout(() => {
        if (!anchor.isConnected) return
        void (async () => {
          try {
            await pending.current?.target.prepare?.(lifetime.signal)
            if (!lifetime.signal.aborted && anchor.isConnected && pending.current) show(pending.current)
          } catch (cause) {
            if (!lifetime.signal.aborted && pending.current?.anchor === anchor) {
              show({...pending.current, failed: true, error: cause instanceof Error ? cause.message : 'This preview could not open.'})
            }
          }
        })()
      }, 450)
    },
    // Activation consumes the current hover/focus intent, including focus
    // caused by pointerdown. Only leaving and entering again can preview it.
    activate: anchor => {activated.current = anchor; close()},
    update: (target, anchor) => {
      if (!anchor) return
      if (!target) {if (pending.current?.anchor === anchor || preview?.anchor === anchor) close(); return}
      if (pending.current?.anchor === anchor) pending.current = {...pending.current, target}
      if (preview?.anchor === anchor && preview.target.address !== target.address) close()
      setRetained(current => {
        const held = [...current].find(([, value]) => value.anchor === anchor)
        if (!held || held[1].target === target) return current
        const entries = new Map(current)
        if (held[0] === target.address) entries.set(held[0], {...held[1], target})
        else entries.delete(held[0])
        return entries
      })
    },
    keep: anchor => {if (preview?.anchor === anchor) {if (pending.current?.lifetime !== preview.lifetime) pending.current?.lifetime.abort(); pending.current = preview; clear()}},
    leave: anchor => {
      if (activated.current === anchor) activated.current = undefined
      if (pending.current?.anchor !== anchor) return
      clear(); phase.current = 'close'
      timer.current = setTimeout(() => {
        const held = [preview?.anchor, pending.current?.anchor, panel.current].some(node => node && (node.matches(':hover') || node.contains(document.activeElement)))
        if (!held) close()
      }, 300)
    }, close,
  }
  const latest = useRef(controller)
  latest.current = controller
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && pending.current && !document.querySelector('dialog[open]') && !panel.current?.querySelector('[data-selection-layer]')) {
        event.preventDefault(); event.stopImmediatePropagation(); latest.current.close()
      }
    }
    // A modal takes focus and dismissal ownership. A delayed preview from the
    // previous control must not appear over it or consume its Escape.
    const modal = () => latest.current.close()
    window.addEventListener('keydown', escape, true)
    window.addEventListener('berry:dialog', modal)
    return () => {
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('berry:dialog', modal)
    }
  }, [])
  useEffect(() => () => {clearTimeout(timer.current); pending.current?.lifetime.abort()}, [])
  useEffect(() => () => preview?.lifetime.abort(), [preview?.lifetime])
  return <Previews.Provider value={controller}>{children}{[...retained].map(([key, held]) => <PreviewPanel key={key}
    preview={held} shown={address === key} preparing={pending.current?.lifetime === held.lifetime && !held.lifetime.signal.aborted}
    prepared={() => {if (pending.current?.lifetime === held.lifetime && !held.lifetime.signal.aborted) setAddress(key)}}
    discard={() => setRetained(current => {
      if (current.get(key)?.lifetime !== held.lifetime) return current
      const entries = new Map(current)
      entries.delete(key)
      return entries
    })}
    panel={panel} controller={controller} close={close} setError={error => setRetained(current => {
      if (current.get(key)?.lifetime !== held.lifetime) return current
      return new Map(current).set(key, {...current.get(key)!, error})
    })} />)}</Previews.Provider>
}

function PreviewPanel(props: {preview: Entry; shown: boolean; preparing: boolean; prepared(): void; discard(): void
  panel: {current: HTMLDivElement | null}; controller: Controller; close(): void; setError(message: string): void}) {
  return <Presentation>{ready => <PreviewContent {...props} ready={ready} />}</Presentation>
}

function PreviewContent({preview, shown, preparing, prepared, discard, ready, panel, controller, close, setError}: Parameters<typeof PreviewPanel>[0] & {ready: boolean}) {
  const nodeRef = useRef<HTMLDivElement>(null), [container] = useState(() => document.createElement('div'))
  const lifetime = useMemo(() => ({snapshot: () => preview.lifetime.signal.aborted, subscribe: (changed: () => void) => {
    preview.lifetime.signal.addEventListener('abort', changed)
    return () => preview.lifetime.signal.removeEventListener('abort', changed)
  }}), [preview.lifetime])
  const aborted = useSyncExternalStore(lifetime.subscribe, lifetime.snapshot)
  const [attached, setAttached] = useState(false), active = shown || preparing && !aborted
  const [expired, setExpired] = useState<AbortController>()
  const failed = expired === preview.lifetime
  usePresentationReady(attached)
  useLayoutEffect(() => {if (aborted && !ready) discard()}, [aborted, ready, discard])
  useEffect(() => {
    if (!preparing || ready || aborted) return
    const timer = setTimeout(() => setExpired(preview.lifetime), 30000)
    return () => clearTimeout(timer)
  }, [preparing, ready, aborted, preview.lifetime])
  const {color, radius, font, type, stroke, shadow} = useStyle()
  // The portal's container is stable even when the same source is approached
  // from another workspace. Moving it preserves its renderer and loaded bytes.
  useLayoutEffect(() => {
    container.style.display = active ? 'contents' : 'none'
    if (!active) return
    const parent = preview.anchor.closest<HTMLElement>('[data-selection-comment]') ?? document.body
    if (container.parentElement !== parent) {
      if (container.isConnected) parent.moveBefore(container, null)
      else parent.append(container)
    }
    setAttached(true)
  }, [active, preview.anchor, container])
  useLayoutEffect(() => () => container.remove(), [container])
  useLayoutEffect(() => {if (attached && preparing && ready) prepared()}, [attached, preparing, ready, prepared])
  useLayoutEffect(() => {
    const node = nodeRef.current
    if (!active || !node) return
    const position = () => {
      if (!preview.anchor.isConnected || !preview.anchor.getClientRects().length) {close(); return}
      const box = preview.anchor.getBoundingClientRect()
      if (box.bottom < 0 || box.top > window.innerHeight) {close(); return}
      positionPopover(node, preview.anchor, preview.target.options?.side ?? 'bottom', 8)
    }
    node.showPopover()
    position()
    const resize = new ResizeObserver(position)
    resize.observe(node); resize.observe(preview.anchor)
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !node.contains(event.target) && !preview.anchor.contains(event.target)) close()
    }
    // Focusing a document inside the card blurs its parent window. The frame
    // keeps its input, scrolling and selection without dismissing its preview.
    const blur = () => {if (!node.contains(document.activeElement)) close()}
    window.addEventListener('pointerdown', outside, true)
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    window.addEventListener('blur', blur)
    return () => {
      node.hidePopover()
      resize.disconnect()
      window.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('scroll', position, true); window.removeEventListener('resize', position); window.removeEventListener('blur', blur)
    }
  }, [active, attached, preview.anchor, preview.target.options?.side])
  useLayoutEffect(() => {
    if (!shown) return
    panel.current = nodeRef.current
    return () => {if (panel.current === nodeRef.current) panel.current = null}
  }, [shown, panel])
  const options = preview.target.options, status = preview.target.status
  const gesture = useRef<{x: number; y: number; moved: boolean} | undefined>(undefined)
  const open = () => {
    try {void Promise.resolve(preview.target.open()).then(close, cause => setError(cause instanceof Error ? cause.message : 'This item could not be opened.'))}
    catch (cause) {setError(cause instanceof Error ? cause.message : 'This item could not be opened.')}
  }
  return attached ? createPortal(<ScreenActivity active={active}>
    <div ref={nodeRef} popover="manual" role={shown ? 'dialog' : undefined} aria-label="Preview" data-preview={shown ? '' : undefined}
      inert={!shown} aria-hidden={!shown} tabIndex={shown ? 0 : -1} aria-description={`Press Enter to open ${preview.target.title}`}
      onPointerDownCapture={event => {gesture.current = {x: event.clientX, y: event.clientY, moved: false}}}
      onPointerMoveCapture={event => {const start = gesture.current; if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) start.moved = true}}
      onScrollCapture={() => {if (gesture.current) gesture.current.moved = true}}
      onClick={event => {
        const target = event.target
        // A document, control, selection or scroll owns its gesture. Only a
        // plain card click navigates; there is no overlaid button intercepting it.
        if (event.defaultPrevented || event.button !== 0 || gesture.current?.moved || !(target instanceof Element)
          || target.closest(`${fields}, a, button, [role="button"], [role="link"], video, audio, iframe, [data-code-block], [data-selection-layer]`)
          || window.getSelection()?.isCollapsed === false) return
        open()
      }}
      onKeyDown={event => {if (event.target === event.currentTarget && event.key === 'Enter') {event.preventDefault(); open()}}}
      onPointerEnter={() => controller.keep(preview.anchor)} onPointerLeave={() => controller.leave(preview.anchor)} onFocusCapture={() => controller.keep(preview.anchor)}
      onBlurCapture={event => {if (!event.currentTarget.contains(event.relatedTarget)) controller.leave(preview.anchor)}}
      style={{position: 'fixed', inset: 'auto', margin: 0, padding: 0, width: `min(${options?.width ?? 440}px, calc(100vw - 16px))`,
        maxWidth: 'var(--berry-popover-max-width, calc(100vw - 16px))', maxHeight: 'var(--berry-popover-max-height, calc(100dvh - 16px))',
        // Hidden visibility suspends iframe animation frames in Chromium. A
        // preparing decoder must paint before its readiness can reveal it.
        opacity: shown ? 1 : 0, pointerEvents: shown ? 'auto' : 'none',
        boxSizing: 'border-box', display: 'flex', flexDirection: 'column', border: `${stroke(1)}px solid ${color.border}`, borderRadius: radius(12),
        boxShadow: shadow(6, 24), background: color.surface, color: color.ink, fontFamily: font.sans, ...cssType(type.bodySmall), overflow: 'hidden', cursor: 'pointer'}}>
      {options?.header !== false && <div data-testid="preview-heading" style={{display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px'}}>
        <span title={preview.target.address} style={{flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{preview.target.title}</span>
        {status && <span role="status" data-testid="preview-status" style={{display: 'flex', alignItems: 'center', gap: 6, color: status.problem ? color.danger : color.secondary}}>
          {status.working && <ProgressIndicator label={status.label} />}{status.label}</span>}
      </div>}
      <div
        style={{maxHeight: options?.height ?? 320, minHeight: 0, flexShrink: 1, display: 'flex', flexDirection: 'column', overflow: options?.scroll === false ? 'hidden' : 'auto',
          cursor: options?.interactive === false ? 'pointer' : undefined}}>
        <PreviewViewport options={options}>
          {failed ? <p role="alert" style={{padding: 12}}>The preview could not finish loading. Open this item to view its content.</p>
            : !preview.failed && (preview.target.preview?.(close) ?? <p style={{padding: 12}}>Open this item to view its content.</p>)}
        </PreviewViewport>
      </div>
      {preview.error && <p role="alert" style={{padding: '0 12px', color: color.danger}}>{preview.error}</p>}
    </div></ScreenActivity>, container) : null
}

export function Preview({target, children}: PreviewProps) {
  const controller = useContext(Previews), anchor = useRef<HTMLElement | null>(null), latest = useRef(controller)
  latest.current = controller
  // The visible preview follows its source's observations without reopening,
  // fetching another transcript or retaining a stale action after removal.
  useEffect(() => {latest.current?.update(target, anchor.current)}, [target])
  useEffect(() => () => latest.current?.update(undefined, anchor.current), [])
  const source = (node: HTMLElement) => anchor.current = node.firstElementChild as HTMLElement ?? node
  return <span style={{display: 'contents'}}
    onPointerEnter={event => {if (target && event.pointerType !== 'touch') controller?.enter(target, source(event.currentTarget))}}
    onPointerLeave={event => controller?.leave(source(event.currentTarget))}
    onFocusCapture={event => {if (target) controller?.enter(target, source(event.currentTarget))}}
    onBlurCapture={event => {if (!(event.relatedTarget instanceof Element) || !event.relatedTarget.closest('[data-preview]')) controller?.leave(source(event.currentTarget))}}
    onPointerDownCapture={event => controller?.activate(source(event.currentTarget))}
    onClickCapture={event => controller?.activate(source(event.currentTarget))}
    onContextMenuCapture={event => controller?.activate(source(event.currentTarget))}>{typeof children === 'function'
      ? children(() => {if (target && anchor.current) controller?.enter(target, anchor.current)}) : children}</span>
}
