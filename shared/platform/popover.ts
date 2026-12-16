import {placePopover, type Side} from '../ui/geometry.ts'

// DOM measurement and native caption exclusion are shared by menus and
// previews. Their content and dismissal lifetimes remain with their owners.
export function positionPopover(node: HTMLElement, anchor: HTMLElement, side: Side, gap: number) {
  const edge = 8
  const top = Math.max(edge, ...[...document.querySelectorAll('[data-window-bar]')]
    .map(bar => bar.getBoundingClientRect().bottom + 4))
  const position = placePopover(anchor.getBoundingClientRect(), {width: node.offsetWidth, height: node.offsetHeight},
    {left: edge, top, right: window.innerWidth - edge, bottom: window.innerHeight - edge}, side, gap)
  Object.assign(node.style, {left: `${position.left}px`, top: `${position.top}px`})
  node.style.setProperty('--berry-popover-max-width', `${position.maxWidth}px`)
  node.style.setProperty('--berry-popover-max-height', `${position.maxHeight}px`)
}
