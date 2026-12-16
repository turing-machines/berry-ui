import type {Destination} from '../../host/ui/destination.ts'
import {parseDestination} from '../../host/ui/destination.ts'

export type FileLink = Readonly<{kind: 'file'; path: string; line?: number; endLine?: number}>
export type LinkTarget = FileLink | Readonly<{kind: 'destination'; destination: Destination}> | Readonly<{kind: 'web'; href: string}> | Readonly<{kind: 'email'; href: string; address: string}>

/** Interpret a link once, before Markdown validation, preview or navigation.
 * A filesystem path is data for the selected Computer, never a browser URL. */
export function linkTarget(value: string): LinkTarget | undefined {
  if (!value || value.length > 8192 || /[\x00-\x1f\x7f]/.test(value)) return
  try {
    let unc = value.startsWith('\\\\')
    if (value.startsWith('berry:')) return {kind: 'destination', destination: parseDestination(value)}
    const windows = /^[a-z]:[\\/]/i.test(value)
    const relativeLine = /^[^:/]+\.[^:/]+:[1-9]\d*(?::[1-9]\d*)?$/.test(value)
    if (!windows && !relativeLine && /^[a-z][\w+.-]*:/i.test(value)) {
      const url = new URL(value)
      if (url.username || url.password) return
      if (url.protocol === 'http:' || url.protocol === 'https:') return {kind: 'web', href: url.href}
      if (url.protocol === 'mailto:') {
        const address = decodeURIComponent(url.pathname)
        if (!address || /[\x00-\x20\x7f]/.test(address)) return
        return {kind: 'email', href: url.href, address}
      }
      if (url.protocol !== 'file:' || url.search) return
      unc = !!url.hostname && url.hostname !== 'localhost'
      value = (unc ? '//' + url.hostname : '') + url.pathname + url.hash
      if (/^\/[a-z]:\//i.test(value)) value = value.slice(1)
    }
    if (/[\x00-\x1f\x7f]/.test(value) || value.startsWith('//') && !unc) return
    const match = /(?:#L([1-9]\d*)(?:-L([1-9]\d*))?|:([1-9]\d*)(?::[1-9]\d*)?)$/.exec(value)
    const rawPath = match ? value.slice(0, match.index) : value
    if (/[?#]/.test(rawPath)) return
    const path = decodeURIComponent(rawPath).replace(/\\/g, '/')
    if (!path || path.startsWith('//') && (!unc || !/^\/\/[^/]+\/[^/]+(?:\/|$)/.test(path))
      || /[\x00-\x1f\x7f]/.test(path) || !/^(?:\/|~\/|\.{1,2}\/|[a-z]:\/)|^[^:]+(?:\/|\.[^/]+)/i.test(path)) return
    const line = match ? Number(match[1] ?? match[3]) : undefined, endLine = match?.[2] ? Number(match[2]) : undefined
    if (line !== undefined && !Number.isSafeInteger(line) || endLine !== undefined && (!Number.isSafeInteger(endLine) || endLine < line!)) return
    return {kind: 'file', path, ...line === undefined ? {} : {line}, ...endLine === undefined ? {} : {endLine}}
  } catch {return undefined}
}

export const linkHref = (value: string): string | undefined => {
  const target = linkTarget(value)
  return target ? target.kind === 'web' || target.kind === 'email' ? target.href : value : undefined
}
