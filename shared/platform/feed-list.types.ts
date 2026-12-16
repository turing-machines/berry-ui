import type {ReactElement, Ref} from 'react'

// Where a reader stopped: the item at the viewport's top edge, and how far
// that edge lies below the item's top. A null offset opens the item's beginning
// below the overlaid chrome with reading space, before any geometry is known.
export type FeedAnchor = Readonly<{id: string; offset: number | null}>
// A bounded window of a longer ordered history, the conversation's messages
// or an agent's calls, that pages at either edge and remembers where its
// reader stopped. Its owner reads the pages; the list only asks for them.
export interface FeedWindow {
  readonly hasOlder: boolean
  readonly hasNewer: boolean
  history(direction: 'older' | 'newer' | 'latest'): Promise<void>
  remember(anchor: FeedAnchor | null): void
}
// How many items a window holds before it trims at the end the reader left,
// and how many it keeps then: the browser lays out every row of a window.
// A window also holds at most so many bytes of content, as a message may
// carry a picture of a few megabytes inline.
export const windowBound = Object.freeze({maximum: 240, trimmed: 180, bytes: 64 * 1048576})
export type FeedListHandle = {remember(): void; latest(): Promise<void>}
export type FeedListProps<Item extends Readonly<{id: string}>> = {
  ref: Ref<FeedListHandle>
  feed: FeedWindow
  items: readonly Item[]
  // A page is being read; the reader's movement asks for no other meanwhile.
  loading: boolean
  // The reader's saved place, where a new window opens instead of its end.
  anchor?: FeedAnchor | null | undefined
  // An explicit navigation places the reader at anchor, or the end when null.
  positionRequest?: number | undefined
  label: string
  testID: string
  inset: number
  header: ReactElement | null
  footer: ReactElement
  empty: ReactElement
  renderItem(item: Item): ReactElement
  // Everything besides the item itself that decides its row: a row draws
  // again only when its item or this revision changes.
  revision(item: Item): string
  onAtBottom(value: boolean): void
}
