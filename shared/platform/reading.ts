import {useLayoutEffect} from 'react'
import type {FeedAnchor} from './feed-list.types.ts'

// A feed's row of one item.
export const itemRow = (node: HTMLElement, id: string) => [...node.querySelectorAll<HTMLElement>('[data-feed-item]')].find(row => row.dataset.feedItem === id)

// Browser layout and RN cell measurements use different containing blocks.
// Read actual viewport geometry on web, including padding and fractional pixels.
export function readingAnchor(node: HTMLElement | null): FeedAnchor | undefined {
  if (!node) return undefined
  const view = node.getBoundingClientRect(), middle = view.top + view.height / 2
  let visible: FeedAnchor | undefined
  for (const row of node.querySelectorAll<HTMLElement>('[data-feed-item]')) {
    // Hidden screens retain layout and their reading position. Painting and
    // hit testing do not decide whether a row has usable geometry.
    if (!row.getClientRects().length) continue
    const bounds = row.getBoundingClientRect()
    if (bounds.bottom <= view.top + 1 || bounds.top >= view.bottom) continue
    visible = {id: row.dataset.feedItem!, offset: view.top - bounds.top}
    // Hold the message the reader sees in the middle. An earlier message can
    // cross the top edge and grow without being the reader's current message.
    if (bounds.bottom >= middle) return visible
  }
  return visible
}

// A sandboxed diagram keeps the wheel for its own zoom and hands the rest of a
// reading gesture to the feed as a `berry:reading` delta; the feed moves by it.
export function useEmbeddedReading(node: HTMLElement | null) {
  useLayoutEffect(() => {
    if (!node) return
    const relay = (event: Event) => {
      const delta = event instanceof CustomEvent ? event.detail : undefined
      if (typeof delta === 'number' && Number.isFinite(delta)) node.scrollBy({top: delta, behavior: 'instant'})
    }
    node.addEventListener('berry:reading', relay)
    return () => node.removeEventListener('berry:reading', relay)
  }, [node])
}
