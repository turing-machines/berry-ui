import {useCallback, useEffect, useMemo, useSyncExternalStore} from 'react'
import type {Storage} from '../storage.ts'
import {Preference} from '../preference.ts'

/** A choice this device keeps for every runtime and every reload: its theme
 * and style, a pane's width. It is read once; choices are
 * shown at once and saved in the order they are made, and a choice that could
 * not be saved stays on screen while the failure is reported. */
export function usePreference<T>(storage: Storage | undefined, key: string, name: string, read: (saved: string) => T | undefined, initial: T) {
  const preference = useMemo(() => storage ? Preference.of(storage, key) : new Preference(), [storage, key])
  const state = useSyncExternalStore(preference.subscribe, preference.snapshot)
  useEffect(() => {void preference.load()}, [preference])
  const choose = useCallback((next: T) => preference.choose(String(next)), [preference])
  return {value: state.value === null ? initial : read(state.value) ?? initial, choose, ready: state.ready,
    error: state.error ? `${name} could not be ${state.error === 'read' ? 'restored' : 'saved'}` : ''}
}
