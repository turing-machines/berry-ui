export type Side = 'top' | 'bottom' | 'left' | 'right'
type Rect = Readonly<{left: number; top: number; right: number; bottom: number}>

// An anchored surface stays beside its trigger. If neither side fits, it
// shrinks into the larger available area instead of covering its controls.
export function placePopover(anchor: Rect, size: Readonly<{width: number; height: number}>, bounds: Rect, preferred: Side, gap: number) {
  const vertical = preferred === 'top' || preferred === 'bottom'
  const opposite: Record<Side, Side> = {top: 'bottom', bottom: 'top', left: 'right', right: 'left'}
  const edge = {top: Math.min(bounds.bottom, anchor.top - gap), bottom: Math.max(bounds.top, anchor.bottom + gap),
    left: Math.min(bounds.right, anchor.left - gap), right: Math.max(bounds.left, anchor.right + gap)}
  const space: Record<Side, number> = {top: edge.top - bounds.top, bottom: bounds.bottom - edge.bottom,
    left: edge.left - bounds.left, right: bounds.right - edge.right}
  const other = opposite[preferred], extent = vertical ? size.height : size.width
  const side = space[preferred] >= extent || space[preferred] >= space[other] ? preferred : other
  const maxWidth = Math.max(0, vertical ? bounds.right - bounds.left : space[side])
  const maxHeight = Math.max(0, vertical ? space[side] : bounds.bottom - bounds.top)
  const width = Math.min(size.width, maxWidth), height = Math.min(size.height, maxHeight)
  const align = (start: number, end: number, size: number, low: number, high: number) =>
    Math.max(low, Math.min(start + size <= high ? start : end - size, high - size))
  return {left: vertical ? align(anchor.left, anchor.right, width, bounds.left, bounds.right)
      : side === 'left' ? edge.left - width : edge.right,
    top: !vertical ? align(anchor.top, anchor.bottom, height, bounds.top, bounds.bottom)
      : side === 'top' ? edge.top - height : edge.bottom, maxWidth, maxHeight}
}
