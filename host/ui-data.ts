import type {Value} from '../../runtime/memory/value.ts'

// Apply the publisher's changed paths to the live value. Unchanged paths keep
// the person's edits; arrays are authored values, not position-based identities.
export function reconcileData(previous: Value | undefined, current: Value | undefined, next: Value | undefined): Value | undefined {
  const same = (a: Value | undefined, b: Value | undefined): boolean => {
    if (a === b) return true
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key)
      && same((a as Record<string, Value>)[key], (b as Record<string, Value>)[key]))
  }
  if (same(previous, next)) return current
  if (previous && current && next && typeof previous === 'object' && typeof current === 'object' && typeof next === 'object'
    && !Array.isArray(previous) && !Array.isArray(current) && !Array.isArray(next)) {
    const before = previous as Record<string, Value>, after = next as Record<string, Value>, live = current as Record<string, Value>
    const result = {...live}
    for (const key of new Set([...Object.keys(previous), ...Object.keys(next)])) {
      if (!Object.hasOwn(next, key)) delete result[key]
      else {
        const value = reconcileData(before[key], live[key], after[key])
        if (value !== undefined) Object.defineProperty(result, key, {value, enumerable: true, configurable: true, writable: true})
      }
    }
    return result
  }
  return next
}
