import {capture} from '../../runtime/memory/value.ts'

// Optional fields are absent in published state. Capture detaches the snapshot
// from caller-owned descendants before notifying subscribers.
export function snapshot<T extends object>(value: T): T {
  return capture(Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)), Number.MAX_SAFE_INTEGER) as T
}

// Concrete owners retain their own operation and persistence lifetimes. This
// base owns only the cached observation consumed by useSyncExternalStore.
export abstract class ObservableState<S extends object> {
  #state: S
  readonly #listeners = new Set<() => void>()
  #holding = 0
  #held = false

  protected constructor(initial: S) {this.#state = snapshot(initial)}
  protected get state(): S {return this.#state}
  snapshot = (): S => this.#state
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => {this.#listeners.delete(listener)}
  }
  protected replace(value: S): void {
    this.#state = snapshot(value)
    if (this.#holding) {this.#held = true; return}
    for (const listener of this.#listeners) listener()
  }
  // Work that passes through intermediate states publishes only its result:
  // an observer never sees the state half made, such as a window emptied
  // before it is derived again.
  protected hold<T>(work: () => T): T {
    this.#holding++
    try {return work()}
    finally {
      if (--this.#holding === 0 && this.#held) {
        this.#held = false
        for (const listener of this.#listeners) listener()
      }
    }
  }
  protected publish(change: Partial<S>): void {this.replace({...this.#state, ...change})}
  protected clearSubscribers(): void {this.#listeners.clear()}
}
