import {ObservableState} from './state.ts'
import type {WorkspaceEntry} from './transfer.ts'
import {destinationURL, parseDestination} from '../../host/ui/destination.ts'

const identity = (uri: string) => uri.split('#')[0]!

/** The tabs of a dock in order, one of them in front. A tab is named by the
 * Berry address of what it shows, so opening what is already open brings its
 * tab to the front instead of opening it twice. While the dock follows its
 * agent, the tab the agent acts in comes to the front; the person choosing a
 * tab themselves stops that until they send their next message. */
export type TabGroupState = Readonly<{tabs: readonly string[]; active?: string; navigation?: number; following: boolean}>

export class TabGroup extends ObservableState<TabGroupState> {
  // Tabs in the order they were last in front, most recent first: a closed tab
  // gives the front back to the one used before it, as editors do.
  #recent: readonly string[]
  readonly #accepts: (uri: string) => boolean

  constructor(tabs: readonly string[] = [], active?: string, accepts: (uri: string) => boolean = () => true) {
    const open = [...new Map(tabs.filter(accepts).map(uri => [identity(uri), uri])).values()]
    const front = active !== undefined && open.includes(active) ? active : open[0]
    super({tabs: open, ...(front === undefined ? {} : {active: front, navigation: 0}), following: true})
    this.#recent = front === undefined ? [] : [front]
    this.#accepts = accepts
  }

  /** Opens a tab, or finds it open. Revealed, it comes to the front; otherwise
   * it waits behind the tab in front, unless there is none. */
  open(uri: string, reveal = true): 'presented' | 'reused' | 'rejected' {
    if (!this.#accepts(uri)) return 'rejected'
    const {tabs, active} = this.state, previous = tabs.find(tab => identity(tab) === identity(uri)), reused = previous !== undefined
    if (previous && previous !== uri) this.#recent = this.#recent.map(tab => tab === previous ? uri : tab)
    const front = reveal || active === undefined || active === previous ? uri : active
    this.#show(reused ? tabs.map(tab => tab === previous ? uri : tab) : [...tabs, uri], front, this.state.following, reveal || front !== active)
    return reused ? 'reused' : 'presented'
  }

  close(uri: string): void {
    const tabs = this.state.tabs.filter(tab => tab !== uri)
    if (tabs.length === this.state.tabs.length) return
    this.#recent = this.#recent.filter(tab => tab !== uri)
    this.#show(tabs, this.state.active !== uri ? this.state.active : this.#recent.find(tab => tabs.includes(tab)) ?? tabs[0])
  }

  /** A confirmed move changes the addresses of already open files, including
   * descendants of a moved folder. It neither opens tabs nor changes focus. */
  moveFiles(source: WorkspaceEntry, path: string): void {
    const moved = new Map<string, string>()
    for (const uri of this.state.tabs) {
      let file
      try {file = parseDestination(uri)} catch {continue}
      if (file.kind !== 'file' || file.runtimeId !== source.runtimeId || file.generation !== source.generation || file.resource !== source.resource || file.session !== source.session
        || file.id !== source.path && !(source.directory && file.id.startsWith(source.path + '/'))) continue
      const next = destinationURL({...file, id: path + file.id.slice(source.path.length)})
      if (this.#accepts(next)) moved.set(uri, next)
    }
    this.remap(moved)
  }

  /** A confirmed resource move or replacement updates existing tabs in place.
   * It opens nothing and preserves focus, order and the person's follow choice. */
  remap(changes: ReadonlyMap<string, string>): void {
    const moved = new Map(this.state.tabs.flatMap(uri => {
      const next = changes.get(uri)
      return next && next !== uri && this.#accepts(next) ? [[uri, next] as const] : []
    }))
    if (!moved.size) return
    const remap = (uri: string) => moved.get(uri) ?? uri
    const addresses = new Map(this.state.tabs.map(uri => {const next = remap(uri); return [identity(next), next]}))
    const active = this.state.active && remap(this.state.active)
    if (active) addresses.set(identity(active), active)
    this.#recent = [...new Set(this.#recent.map(uri => addresses.get(identity(remap(uri)))!))]
    this.#show([...addresses.values()], active, this.state.following, false)
  }

  /** The person's own choice of the tab in front: the dock stops following. */
  select(uri: string): void {
    if (this.state.tabs.includes(uri) && (this.state.active !== uri || this.state.following)) this.#show(this.state.tabs, uri, false)
  }

  /** Where the agent acts, as ACP's tool call locations name it: an open tab
   * there comes to the front while the dock follows. */
  located(uri: string): void {
    const open = this.state.tabs.find(tab => identity(tab) === identity(uri))
    if (this.state.following && open !== undefined && this.state.active !== open) this.#show(this.state.tabs, open)
  }

  /** The person sent a message: the dock follows the agent again. */
  follow(): void {
    if (!this.state.following) this.publish({following: true})
  }

  #show(tabs: readonly string[], active: string | undefined, following = this.state.following, navigate = active !== this.state.active): void {
    if (active !== undefined) this.#recent = [active, ...this.#recent.filter(tab => tab !== active)].slice(0, 64)
    // Reopening an address reveals its line again. Following policy and tabs
    // changing behind it never move the reader's position.
    this.replace({tabs, ...(active === undefined ? {} : {active, navigation: (this.state.navigation ?? 0) + Number(navigate)}), following})
  }
}
