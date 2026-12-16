import type {Status} from './ui/status.ts'
import {glyphs} from './ui/glyphs.ts'
import {hasKeys, isObject} from '../../utils/object.ts'
import type {CardField} from './ui/card-fields.ts'

export type SurfacePresentation = Readonly<{title: string; detail: string; status: Status; icon?: keyof typeof glyphs; fields?: readonly CardField[]; collapsible: boolean; dockable: boolean}>

// A document owns its header and opts into each host control independently.
// Publication titles and fallback prose are never an implicit card header.
export function readSurfacePresentation(value: unknown): SurfacePresentation {
  if (!isObject(value) || !hasKeys(value, ['title', 'detail', 'status'], ['icon', 'fields', 'collapsible', 'dockable'])
    || typeof value.title !== 'string' || !value.title || value.title.length > 1000
    || typeof value.detail !== 'string' || value.detail.length > 2000
    || value.fields !== undefined && (!Array.isArray(value.fields) || !value.fields.length || value.fields.length > 8 || value.detail !== ''
      || value.fields.some(field => !isObject(field) || !hasKeys(field, ['label', 'value'])
        || typeof field.label !== 'string' || !field.label || field.label.length > 80 || typeof field.value !== 'string' || field.value.length > 2000)
      || new Set(value.fields.map(field => (field as {label: string}).label)).size !== value.fields.length)
    || !isObject(value.status) || !hasKeys(value.status, ['label'], ['working', 'problem'])
    || typeof value.status.label !== 'string' || value.status.label.length > 100
    || value.status.working !== undefined && typeof value.status.working !== 'boolean'
    || value.status.problem !== undefined && typeof value.status.problem !== 'boolean'
    || value.collapsible !== undefined && typeof value.collapsible !== 'boolean'
    || value.dockable !== undefined && typeof value.dockable !== 'boolean'
    || value.icon !== undefined && (typeof value.icon !== 'string' || !Object.hasOwn(glyphs, value.icon))) throw new Error('Invalid surface presentation')
  return {...value, collapsible: value.collapsible === true, dockable: value.dockable === true} as SurfacePresentation
}

export function formatUnavailable(format: string, formats: readonly string[]): string | undefined {
  if (!formats.includes(format)) return 'This client does not support this interface format.'
}
export const localInterfaceReason = 'This interface is hosted on the runtime device. Open Berry on that device to use it.'

// Documents use a local or delegated application origin; input questions use
// native controls over the authenticated resource API.
export function publicationUnavailable(format: string, formats: readonly string[], reachable: boolean): string | undefined {
  return formatUnavailable(format, formats) ?? (format !== 'input' && !reachable ? localInterfaceReason : undefined)
}
export function siteUnavailable(address: string, sameHost: boolean): string | undefined {
  let url: URL
  try {url = new URL(address)} catch {return 'This interface has an invalid address.'}
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return 'This interface has an invalid address.'
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  const loopback = host === 'localhost' || host.endsWith('.localhost') || /^127\./.test(host) || host === '[::1]'
    || /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]+\]$/.test(host)
  if (host === '0.0.0.0' || host === '[::]') return 'This interface needs a reachable address.'
  if (loopback && !sameHost) return localInterfaceReason
}
