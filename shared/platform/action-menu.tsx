import type {ActionMenuProps} from '../ui/contracts.ts'
import type {MenuAction} from '../ui/action.ts'
import {useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref, type RefObject} from 'react'
import type {View} from 'react-native'
import {Icon} from '../ui/icon.tsx'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {useScreenActive} from '../ui/screen-activity.ts'
import {positionPopover} from './popover.ts'

/** The app's one dropdown menu: a compact list anchored to the control that
 * opens it. Its caller owns every action and its outcome. */
export function ActionMenu({label, title, groups, header, trigger, context = false}: ActionMenuProps) {
  const {color, radius, scaled, selection, components} = useStyle(), id = useId(), anchor = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<'first' | 'last'>()
  const active = useScreenActive()
  if (!active && open) setOpen(undefined)
  const control = typeof trigger === 'function'
    ? trigger({anchor: anchor as unknown as Ref<View>, expanded: !!open, open: () => setOpen('first')})
    : <button ref={anchor as RefObject<HTMLButtonElement>} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={!!open} aria-controls={open ? id : undefined}
      className="berry-menu-trigger" onClick={() => setOpen('first')} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {event.preventDefault(); setOpen(event.key === 'ArrowUp' ? 'last' : 'first')}
      }} style={{border: 0, borderRadius: radius(6), minWidth: components.control.toolbar, minHeight: components.control.toolbar, padding: '0 6px 0 8px', color: color.ink,
        background: open && selection === 'fill' ? color.fill : 'transparent', display: 'flex', alignItems: 'center', gap: scaled(4), cursor: 'pointer', font: 'inherit', maxWidth: '100%'}}>
      {trigger}<Icon name="chevron-down" size={13} color={open && selection === 'ink' ? color.ink : color.muted} />
    </button>
  return <>
    {context ? <div style={{display: 'contents'}} onContextMenu={event => {event.preventDefault(); setOpen('first')}} onKeyDown={event => {
      if (event.key === 'ContextMenu' || event.shiftKey && event.key === 'F10') {event.preventDefault(); setOpen('first')}
    }}>{control}</div> : control}
    {open && <MenuSurface id={id} title={title} groups={groups} header={header} anchor={anchor.current!} focus={open} close={() => setOpen(undefined)} />}
  </>
}

function MenuSurface({id, title, groups, header, anchor, focus, close}: {
  id: string; title: string; groups: readonly (readonly MenuAction[])[]; header: ReactNode; anchor: HTMLElement; focus: 'first' | 'last'; close(): void
}) {
  const {color, scaled, type} = useStyle(), ref = useRef<HTMLDialogElement>(null), description = useId()
  const sections = groups.filter(group => group.length)
  useEffect(() => {
    const menu = ref.current!
    const place = () => positionPopover(menu, anchor, 'bottom', 4)
    menu.showModal(); place()
    const items = menu.querySelectorAll<HTMLButtonElement>('button[role^="menuitem"]')
    items[focus === 'last' ? items.length - 1 : 0]?.focus()
    const observer = new ResizeObserver(place); observer.observe(menu); observer.observe(anchor)
    window.addEventListener('resize', place)
    window.dispatchEvent(new Event('berry:dialog'))
    return () => {
      observer.disconnect(); window.removeEventListener('resize', place); menu.close()
      window.dispatchEvent(new Event('berry:dialog'))
      if (anchor.checkVisibility({visibilityProperty: true}) && !anchor.closest('[inert]')) anchor.focus({preventScroll: true})
    }
  }, [anchor, focus])
  const keyboard = (event: KeyboardEvent<HTMLDialogElement>) => {
    const items = [...ref.current!.querySelectorAll<HTMLButtonElement>('button[role^="menuitem"]')]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    let next: number | undefined
    if (event.key === 'ArrowDown') next = (index + 1) % items.length
    if (event.key === 'ArrowUp') next = (index + items.length - 1) % items.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = items.length - 1
    if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      next = items.findIndex((item, offset) => offset > index && item.getAttribute('aria-label')?.toLowerCase().startsWith(event.key.toLowerCase()))
      if (next < 0) next = items.findIndex(item => item.getAttribute('aria-label')?.toLowerCase().startsWith(event.key.toLowerCase()))
    }
    if (next !== undefined && next >= 0) {event.preventDefault(); items[next]?.focus()}
    // Restore the trigger while retaining the browser's ordinary Tab movement.
    if (event.key === 'Tab') close()
  }
  return <dialog ref={ref} id={id} role="menu" aria-label={title} aria-describedby={header ? description : undefined} className="berry-action-menu" onKeyDown={keyboard}
    onCancel={event => {event.preventDefault(); event.stopPropagation(); close()}} onClick={event => {
      if (event.target !== event.currentTarget) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
    }} style={{position: 'fixed', margin: 0, width: 'max-content', minWidth: scaled(168),
      maxWidth: 'min(280px, var(--berry-popover-max-width, calc(100vw - 16px)))',
      maxHeight: 'var(--berry-popover-max-height, calc(100dvh - 16px))', overflowY: 'auto'}}>
    {!!header && <div id={description} style={{display: 'flex', flexDirection: 'column', gap: scaled(2), padding: '6px 8px', maxWidth: scaled(248)}}>{header}</div>}
    {sections.map((group, index) => <div role="group" key={index}>
      {(index > 0 || !!header) && <div role="separator" style={{height: scaled(1), background: color.border, margin: '4px 6px'}} />}
      {group.map(action => <button type="button" role={action.selected === undefined ? 'menuitem' : 'menuitemcheckbox'}
        aria-checked={action.selected} tabIndex={-1} key={action.label} aria-label={action.label} aria-disabled={action.disabled || undefined}
        onClick={() => {if (!action.disabled) {close(); action.onPress()}}}
        className="berry-menu-item" style={{display: 'flex', alignItems: 'center', width: '100%', textAlign: 'left',
          cursor: action.disabled ? 'default' : 'pointer'}}>
        <Icon name={action.icon} size={15} color={color.secondary} />
        <span style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', padding: action.description ? '4px 0' : 0}}>
          <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{action.label}</span>
          {action.description && <span style={{color: color.secondary, ...cssType(type.bodySmall)}}>{action.description}</span>}
        </span>
        {action.selected && <Icon name="check" size={14} color={color.accent} />}
      </button>)}
    </div>)}
  </dialog>
}
