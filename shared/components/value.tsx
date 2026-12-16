import {Code} from '../platform/code'
import {Prose} from '../platform/prose'

/** Common passive result view. Raw JSON and code never become authored UI.
 * Embedded in an account of work, it reads whole and unframed, as the account's details do. */
export function Value({value, embedded = false}: {value: unknown; embedded?: boolean}) {
  if (typeof value === 'string') return <Prose text={value} embedded={embedded} />
  if (value === undefined) return null
  return <Code text={JSON.stringify(value, null, 2) ?? String(value)} language="json" embedded={embedded} />
}
