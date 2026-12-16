import {isMediaPart, readContent, type MediaPart} from '../../adapters/content/parts.ts'
import type {Value} from '../../runtime/memory/value.ts'
import {hasKeys, isObject} from '../../utils/object.ts'
import type {ConversationReference} from '../../host/ui/destination.ts'

/** A presentation address. It grants no operation and creates no work. */
export type UIReference = ConversationReference | {kind: 'execution'; id: string} | {kind: 'file'; part: MediaPart}
// Work a reference opens beside the conversation: a thread, or technical work.
export type OpenedReference = Exclude<UIReference, {kind: 'file'}>

export function readUIReference(value: unknown): UIReference {
  if (isObject(value) && hasKeys(value, ['kind', 'id']) && ['session', 'thread', 'execution'].includes(String(value.kind))
    && typeof value.id === 'string' && /^[A-Za-z0-9._:/-]{1,512}$/.test(value.id)) return {kind: value.kind as OpenedReference['kind'], id: value.id}
  if (isObject(value) && hasKeys(value, ['kind', 'part']) && value.kind === 'file') {
    const part = readContent({parts: [value.part as Value]})?.parts[0]
    if (part && isMediaPart(part)) return {kind: 'file', part}
  }
  throw new Error('Invalid UI reference')
}
