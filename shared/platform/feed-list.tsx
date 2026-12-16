import {memo, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactElement} from 'react'
import {useStyle} from '../ui/style.tsx'
import {useWindowInset} from '../ui/window-inset.tsx'
import {itemRow, readingAnchor, useEmbeddedReading} from './reading.ts'
import {fadeUnderBar} from './window-bar'
import type {FeedAnchor, FeedListProps} from './feed-list.types.ts'

type Placement = Readonly<{kind: 'end'} | {kind: 'anchor'; anchor: FeedAnchor}>
// How near an edge a reader's movement pages the window, and how close to the
// end counts as the end, in CSS pixels; and how long after the reader's own
// input a scroll is still theirs, in milliseconds.
const pagingMargin = 800, endTolerance = 2, inputWindow = 500

// A feed is one native scroller over the bounded window of items its owner
// pages, as Signal, Telegram and Element draw their conversations: no per-item
// virtualization. It lays out bottom-up around one chronological column: at
// the end (scrollTop 0) the view stays pinned while items stream and arrive,
// and anything that changes size above what the reader sees moves nothing on
// screen. Reading higher, the list itself holds the reader's place against
// whatever changes below it (see the held item). Otherwise it writes the
// position only for explicit navigation: opening at a bookmark, going to the
// latest items and settling within a pixel or two of the end once a gesture is over.
// A row of the window draws again only when its item or its revision changes,
// so an arriving or streaming item redraws itself, not the window.
const Row = memo(function Row<Item>({item, render}: {item: Item; revision: string; render(item: Item): ReactElement}) {
  return render(item)
}, (previous, next) => previous.item === next.item && previous.revision === next.revision) as <Item>(props: {item: Item; revision: string; render(item: Item): ReactElement}) => ReactElement

export function FeedList<Item extends Readonly<{id: string}>>({ref, feed, items, loading, anchor, positionRequest, label, testID, inset, header, footer, empty, renderItem, revision, onAtBottom}: FeedListProps<Item>) {
  const {color, scaled, measure} = useStyle(), {top: under} = useWindowInset()
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const column = {boxSizing: 'border-box' as const, width: '100%', maxWidth: measure.contentWidth, marginInline: 'auto', paddingInline: scaled(18), display: 'flow-root'}
  const placement = useRef<Placement | undefined>(anchor ? {kind: 'anchor', anchor} : {kind: 'end'})
  // One bookmark owns the reader's place, including during layout changes.
  // Holding its bottom would move already visible content when that message
  // grows. Preserve its top and compensate only layout drift, excluding the
  // reader's scrolling since the bookmark. Mutation and resize observation
  // restore it before paint; native anchoring is disabled to avoid two owners.
  const held = useRef<{anchor: FeedAnchor; top: number} | undefined>(undefined)
  const viewed = useRef<HTMLDivElement | null>(null)
  const resized = useRef<ResizeObserver | undefined>(undefined)
  const shown = useRef<readonly string[]>([]), lastTop = useRef(0), atEnd = useRef<boolean | undefined>(undefined)
  const latestState = useRef({loading, feed}); latestState.current = {loading, feed}
  useEmbeddedReading(node)

  const place = (view: HTMLDivElement, target: Placement) => {
    const row = target.kind === 'anchor' ? itemRow(view, target.anchor.id) : undefined
    // The anchor's offset is how far the viewport's top lies below the row's top.
    if (target.kind === 'anchor' && row) view.scrollBy({top: row.getBoundingClientRect().top - view.getBoundingClientRect().top
      + (target.anchor.offset ?? -under - scaled(24)), behavior: 'instant'})
    else view.scrollTop = 0
    hold(view)
  }
  // At the end nothing is held: the reversed column keeps the end in view.
  const hold = (view: HTMLDivElement) => {
    const seen = -view.scrollTop <= endTolerance && !latestState.current.feed.hasNewer ? undefined : readingAnchor(view)
    held.current = seen ? {anchor: seen, top: view.scrollTop} : undefined
  }
  // The held item goes back to where the reader's own scrolling has put it;
  // then the place is taken again.
  const keep = (view: HTMLDivElement) => {
    const kept = held.current, row = kept && itemRow(view, kept.anchor.id)
    if (kept && row) {
      const drift = row.getBoundingClientRect().top - view.getBoundingClientRect().top + (kept.anchor.offset ?? 0) + view.scrollTop - kept.top
      if (Math.abs(drift) >= 0.5) view.scrollBy({top: drift, behavior: 'instant'})
    }
    hold(view)
  }
  // The view, every row, the column holding them and the edges it pads are
  // watched: one row growing as another shrinks leaves the column's size
  // unchanged, and the view itself changes height under a notice or a resize.
  const watched = (element: HTMLDivElement | null) => {
    if (!element) return
    resized.current ??= new ResizeObserver(() => {if (viewed.current) keep(viewed.current)})
    const observer = resized.current
    observer.observe(element)
    return () => observer.unobserve(element)
  }
  // Whether the reader is at the feed's live end, reported only on change.
  const report = (view: HTMLDivElement) => {
    const value = -view.scrollTop <= endTolerance && !latestState.current.feed.hasNewer
    if (value !== atEnd.current) {atEnd.current = value; onAtBottom(value)}
    return value
  }
  const remember = () => {
    if (!node) return
    latestState.current.feed.remember(report(node) ? null : readingAnchor(node) ?? null)
  }
  // A page joined at either end keeps the reader at the held item.
  const page = (direction: 'older' | 'newer') => {
    remember()
    void latestState.current.feed.history(direction)
  }

  // A new window places the reader once, at the bookmark or the end; a window
  // paged from the one shown keeps them by the held item.
  useLayoutEffect(() => {
    if (!node) return
    const ids = items.map(item => item.id), previous = new Set(shown.current)
    shown.current = ids
    const overlaps = ids.some(id => previous.has(id))
    const target = placement.current ?? (!overlaps && ids.length ? anchor ? {kind: 'anchor', anchor} as const : {kind: 'end'} as const : undefined)
    if (target && ids.length) {placement.current = undefined; place(node, target)}
    lastTop.current = node.scrollTop
    report(node)
  }, [items, loading, node])

  // A window shorter than the view and its paging margin reads on by itself,
  // as Element fills its timeline: the reader never waits at a short page, and
  // a message as large as a pasted screenshot leaves no gap above.
  useLayoutEffect(() => {
    if (node && !loading && feed.hasOlder && node.scrollHeight - node.clientHeight < pagingMargin) page('older')
  }, [items, loading, node])

  // Movement toward an edge pages the window; settling saves the bookmark.
  useLayoutEffect(() => {
    if (!node) return
    let frame: number | undefined, input = -Infinity
    // Anchoring moves the position too, as a window pages or content resizes;
    // only movement that follows the reader's own input may page again.
    const reading = () => {input = performance.now()}
    // At the window's own edge the browser cannot scroll further, so the wheel
    // itself asks for the next window.
    const wheel = (event: WheelEvent) => {
      reading()
      const {loading, feed} = latestState.current
      if (loading || !event.deltaY || event.ctrlKey) return
      const toOldest = node.scrollHeight - node.clientHeight + node.scrollTop, toEnd = -node.scrollTop
      if (event.deltaY < 0 && toOldest <= endTolerance && feed.hasOlder) page('older')
      else if (event.deltaY > 0 && toEnd <= endTolerance && feed.hasNewer) page('newer')
    }
    const scroll = () => {
      const moved = node.scrollTop - lastTop.current
      lastTop.current = node.scrollTop
      report(node)
      keep(node)
      const {loading, feed} = latestState.current
      if (loading || !moved || frame !== undefined || performance.now() - input > inputWindow) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        const toOldest = node.scrollHeight - node.clientHeight + node.scrollTop, toEnd = -node.scrollTop
        const direction = moved < 0 && toOldest < pagingMargin && feed.hasOlder ? 'older'
          : moved > 0 && toEnd < pagingMargin && feed.hasNewer ? 'newer' : undefined
        if (direction) page(direction)
      })
    }
    const settle = () => {
      // A gesture that stops a pixel short of the end means the end.
      if (node.scrollTop < 0 && -node.scrollTop <= endTolerance && !latestState.current.feed.hasNewer) node.scrollTop = 0
      remember()
    }
    node.addEventListener('scroll', scroll, {passive: true})
    node.addEventListener('wheel', wheel, {passive: true})
    node.addEventListener('scrollend', settle)
    for (const kind of ['touchmove', 'keydown', 'pointerdown', 'berry:reading'] as const) node.addEventListener(kind, reading, {passive: true})
    return () => {
      node.removeEventListener('scroll', scroll); node.removeEventListener('wheel', wheel); node.removeEventListener('scrollend', settle)
      for (const kind of ['touchmove', 'keydown', 'pointerdown', 'berry:reading'] as const) node.removeEventListener(kind, reading)
      if (frame !== undefined) cancelAnimationFrame(frame)
    }
  }, [node])

  const latest = async () => {
    placement.current = {kind: 'end'}
    if (feed.hasNewer) await feed.history('latest')
    if (node && placement.current) {placement.current = undefined; place(node, {kind: 'end'})}
    feed.remember(null)
  }
  useImperativeHandle(ref, () => ({remember, latest}))
  const positioned = useRef(positionRequest)
  useLayoutEffect(() => {
    if (loading || !node || positioned.current === positionRequest) return
    positioned.current = positionRequest
    if (anchor) {placement.current = undefined; place(node, {kind: 'anchor', anchor}); report(node)}
    else void latest()
  }, [positionRequest, loading, node])

  useLayoutEffect(() => {
    viewed.current = node
    if (!node) return
    const observer = new MutationObserver(() => keep(node))
    observer.observe(node, {childList: true, subtree: true, characterData: true, attributes: true})
    const unwatch = watched(node)
    return () => {observer.disconnect(); unwatch?.()}
  }, [node])
  useLayoutEffect(() => () => resized.current?.disconnect(), [])

  return <div ref={setNode} aria-label={label} data-testid={testID} tabIndex={0}
    // A feed under the window bar reaches the window's top edge and passes under it, fading out
    // beneath it, and under the composer; its scroll padding states the edges they cover.
    style={{flex: 1, minHeight: 0, marginTop: -under, display: 'flex', flexDirection: 'column-reverse', overflowY: 'auto', overflowX: 'hidden',
      overflowAnchor: 'none', overscrollBehavior: 'contain', scrollbarGutter: 'stable', scrollPaddingTop: under, scrollPaddingBottom: inset,
      background: color.ground, ...fadeUnderBar(under)}}>
    {/* One chronological column. A short feed starts at the top; one with
        earlier history to read stays at the bottom, as a longer one does,
        so a page joined above it moves nothing on screen. */}
    <div ref={watched} style={{flex: 'none', marginBottom: feed.hasOlder ? 0 : 'auto'}}>
      <div ref={watched} style={{...column, paddingTop: scaled(12) + under}}>{header}</div>
      {items.map(item => <div key={item.id} ref={watched} data-feed-item={item.id} style={column}><Row item={item} revision={revision(item)} render={renderItem} /></div>)}
      <div ref={watched} style={{...column, paddingBottom: inset}}>{items.length ? null : empty}{footer}</div>
    </div>
  </div>
}
