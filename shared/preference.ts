import type {Storage} from './storage.ts'
import {ObservableState} from './state.ts'

type Snapshot = Readonly<{value: string | null; ready: boolean; error?: 'read' | 'write' | undefined}>

// One preference belongs to its storage scope, not to each mounted consumer.
// Its restored value and ordered writes survive navigation and pane creation.
export class Preference extends ObservableState<Snapshot> {
  static readonly #scopes = new WeakMap<Storage, Map<string, Preference>>()
  static of(storage: Storage, key: string): Preference {
    let entries = this.#scopes.get(storage)
    if (!entries) this.#scopes.set(storage, entries = new Map())
    let entry = entries.get(key)
    if (!entry) entries.set(key, entry = new Preference(storage, key))
    return entry
  }
  readonly #storage: Storage | undefined
  readonly #key: string
  #loading: Promise<void> | undefined
  #writes: Promise<void> = Promise.resolve()
  #revision = 0
  constructor(storage?: Storage, key = '') {
    super({value: null, ready: !storage})
    this.#storage = storage; this.#key = key
  }
  load(): Promise<void> {
    if (!this.#storage || this.state.ready) return Promise.resolve()
    const revision = this.#revision
    return this.#loading ??= this.#storage.read(this.#key).then(value => {
      if (revision === this.#revision) this.publish({value, ready: true, error: undefined})
    }, () => {if (revision === this.#revision) this.publish({ready: true, error: 'read'})})
  }
  choose(value: string): Promise<void> {
    const revision = ++this.#revision
    this.publish({value, ready: true, error: undefined})
    if (!this.#storage) return Promise.resolve()
    this.#writes = this.#writes.then(() => this.#storage!.write(this.#key, value))
      .catch(() => {if (revision === this.#revision) this.publish({error: 'write'})})
    return this.#writes
  }
}
