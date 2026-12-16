import {useStyle} from '../ui/style.tsx'
import {createContext, useContext, useEffect, useLayoutEffect, useRef, useImperativeHandle, type ReactNode} from 'react'
import {FlatList, View, type LayoutChangeEvent, type StyleProp, type ViewStyle} from 'react-native'
import type {FeedAnchor, FeedListProps} from './feed-list.types.ts'

type RowLayout = {y: number; height: number}
const Layouts = createContext<(id: string, layout: RowLayout | null) => void>(() => {})
// Measure the list's cells, not an item's nested content: their offsets share
// the scroll view's coordinate system even when earlier rows are virtualized.
function Cell({children, item, style, onLayout, onFocusCapture}: {
  children: ReactNode; item: Readonly<{id: string}>; style: StyleProp<ViewStyle>
  onLayout?: ((event: LayoutChangeEvent) => void) | undefined
  onFocusCapture?: ((event: FocusEvent) => void) | undefined
}) {
  const report = useContext(Layouts)
  useEffect(() => () => report(item.id, null), [report, item.id])
  return <View style={style} {...{onFocusCapture}} onLayout={event => {
    onLayout?.(event); report(item.id, event.nativeEvent.layout)
  }}>{children}</View>
}

export function FeedList<Item extends Readonly<{id: string}>>({ref, feed, items, loading, anchor, positionRequest, label, testID, inset, header, footer, empty, renderItem, onAtBottom: setAtBottom}: FeedListProps<Item>) {
  const {scaled, measure} = useStyle()
  const list = useRef<FlatList<Item>>(null), rows = useRef(new Map<string, RowLayout>())
  // A window that pages or trims at its start moves every row below it.
  const windowStart = useRef(items[0]?.id)
  if (windowStart.current !== items[0]?.id) {rows.current.clear(); windowStart.current = items[0]?.id}
  const current = useRef({items, loading}); current.current = {items, loading}
  const positioned = useRef(positionRequest)
  const following = useRef(!anchor && !feed.hasNewer), restoring = useRef<FeedAnchor | null>(anchor ?? null)
  const gesture = {onScrollBeginDrag: () => {restoring.current = null; following.current = false}}
  const position = useRef(0), size = useRef({height: 0, viewport: 0}), frame = useRef<number | undefined>(undefined)
  const remember = () => {
    if (restoring.current || current.current.loading) return
    const visible = current.current.items.find(item => {
      const row = rows.current.get(item.id)
      return row && row.y <= position.current + 1 && row.y + row.height > position.current + 1
    })
    if (visible) feed.remember({id: visible.id, offset: Math.max(0, position.current - rows.current.get(visible.id)!.y)})
  }
  const settle = () => {
    if (frame.current !== undefined) return
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined
      const anchor = restoring.current
      if (anchor) {
        const offset = anchor.offset ?? -scaled(24)
        const row = rows.current.get(anchor.id)
        if (row) {
          position.current = Math.max(0, row.y + Math.min(offset, Math.max(0, row.height - 1)))
          list.current?.scrollToOffset({offset: position.current, animated: false})
        } else {
          const index = current.current.items.findIndex(item => item.id === anchor.id)
          if (index >= 0 && rows.current.size) list.current?.scrollToIndex({index, viewOffset: -offset, animated: false})
        }
      } else if (following.current) {
        position.current = Math.max(0, size.current.height - size.current.viewport)
        list.current?.scrollToEnd({animated: false})
      }
    })
  }
  const report = useRef<(id: string, layout: RowLayout | null) => void>(() => {})
  // The callback remains stable for FlatList; all changing state is held in refs.
  report.current = (id, layout) => {
    if (layout) {rows.current.set(id, layout); settle(); if (!following.current) remember()}
    else rows.current.delete(id)
  }
  const reportLayout = useRef((id: string, layout: RowLayout | null) => report.current(id, layout)).current
  useLayoutEffect(() => {
    if (loading) return
    const ids = new Set(items.map(item => item.id))
    for (const id of rows.current.keys()) if (!ids.has(id)) rows.current.delete(id)
    const moved = positioned.current !== positionRequest
    positioned.current = positionRequest
    // A layout callback may have recorded a bookmark between send and commit.
    // The explicit return to the end takes precedence over that older measurement.
    const target = anchor
    if (moved) feed.remember(target ?? null)
    const index = target ? items.findIndex(item => item.id === target.id) : -1
    restoring.current = index >= 0 ? target! : null
    following.current = !target && !feed.hasNewer
    setAtBottom(following.current)
    if (index >= 0) list.current?.scrollToIndex({index, viewOffset: -(target!.offset ?? -scaled(24)), animated: false})
    else if (!following.current) {position.current = 0; list.current?.scrollToOffset({offset: 0, animated: false})}
    settle()
  }, [items[0]?.id, loading, positionRequest])
  useLayoutEffect(() => () => {if (frame.current !== undefined) cancelAnimationFrame(frame.current)}, [])
  const latest = async () => {
    restoring.current = null; following.current = true; setAtBottom(true); feed.remember(null)
    if (feed.hasNewer) await feed.history('latest')
    settle()
  }
  useImperativeHandle(ref, () => ({remember, latest}))
  return (
    <Layouts.Provider value={reportLayout}>
    <FlatList ref={list} data={items} keyExtractor={item => item.id} CellRendererComponent={Cell}
      accessibilityLabel={label} testID={testID} style={{flex: 1}}
      initialNumToRender={12} maxToRenderPerBatch={12} windowSize={5} removeClippedSubviews={false}
      keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
      contentContainerStyle={{width: '100%', maxWidth: measure.contentWidth, alignSelf: 'center', paddingHorizontal: scaled(18),
        paddingTop: scaled(12), paddingBottom: inset}}
      onScrollToIndexFailed={({index, averageItemLength}) => {
        if (restoring.current) list.current?.scrollToOffset({offset: averageItemLength * index, animated: false})
      }}
      {...gesture}
      onScroll={({nativeEvent: {contentOffset, contentSize, layoutMeasurement}}) => {
        const atEnd = contentSize.height - layoutMeasurement.height - contentOffset.y <= 3
        if (restoring.current) return
        // Layout, virtualization and a shrinking pending footer also emit scroll
        // events. Only a reading gesture can interrupt following the latest item.
        if (atEnd || !following.current) {
          following.current = atEnd && !feed.hasNewer
          setAtBottom(following.current)
        }
        position.current = contentOffset.y
        if (following.current && !atEnd) settle()
        if (following.current) feed.remember(null); else remember()
        if (!following.current && !current.current.loading) {
          if (contentOffset.y < 300 && feed.hasOlder) void feed.history('older')
          else if (contentSize.height - layoutMeasurement.height - contentOffset.y < 300 && feed.hasNewer) void feed.history('newer')
        }
      }}
      onContentSizeChange={(_width, height) => {size.current.height = height; settle()}}
      onLayout={event => {size.current.viewport = event.nativeEvent.layout.height; settle()}}
      ListHeaderComponent={header} ListFooterComponent={footer} ListEmptyComponent={empty}
      renderItem={({item}) => renderItem(item)} />
    </Layouts.Provider>
  )
}
