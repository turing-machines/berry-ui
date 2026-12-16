import type {Value} from '../../runtime/memory/value.ts'
import {readContent, type Part} from '../../adapters/content/parts.ts'
import {readPresentation, type Presentation} from '../../host/ui/content.ts'
import {readSurface} from '../../host/ui/surface.ts'
import {hasKeys, isObject} from '../../utils/object.ts'
import {fencedCode} from '../../utils/markdown.ts'

// Text transports can carry a Content envelope on its own lines, optionally
// marked as attachments. Both spellings project through the same Content reader.
// Code examples and quoted/user text are never attachment declarations.
function contentText(value: string, provisional: boolean): {text: string; parts: readonly Part[]} {
  const lines = value.split('\n'), text: string[] = [], parts: Part[] = []
  const limit = 262144
  const admit = (body: string): boolean => {
    if (body.length > limit) return false
    try {
      const content = readContent(JSON.parse(body))
      if (!content || parts.length + content.parts.length > 32) return false
      parts.push(...content.parts)
      return true
    } catch { return false }
  }
  let fence = ''
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!, opening = /^(`{3,}|~{3,})(.*)$/.exec(line.trimEnd())
    if (fence) {
      text.push(line)
      if (line.trimEnd() === fence) fence = ''
      continue
    }
    if (provisional && index === lines.length - 1) {
      const pending = /^(`+|~+)([^`~]*)$/.exec(line)
      if (pending && 'attachments'.startsWith(pending[2]!) && (pending[1]!.length >= 3 || !pending[2])) break
    }
    if (opening) {
      if (opening[2] !== 'attachments') {fence = opening[1]!; text.push(line); continue}
      let end = index + 1
      while (end < lines.length && lines[end]!.trimEnd() !== opening[1]) end++
      if (end < lines.length && !admit(lines.slice(index + 1, end).join('\n'))) text.push('Attachment metadata is invalid.')
      index = end
      continue
    }
    // A complete standalone JSON value has an unambiguous boundary, including
    // braces inside strings. Leave other JSON whole so nested parts stay data.
    if (/^ {0,3}[{[]/.test(line)) {
      let body = '', depth = 0, quoted = false, escaped = false, end = index, closed = false
      for (; end < lines.length && body.length <= limit && !closed; end++) {
        const next = lines[end]!
        body += (end === index ? '' : '\n') + next
        for (let at = 0; at < next.length; at++) {
          const char = next[at]
          if (quoted) {
            if (escaped) escaped = false
            else if (char === '\\') escaped = true
            else if (char === '"') quoted = false
          } else if (char === '"') quoted = true
          else if (char === '{' || char === '[') depth++
          else if ((char === '}' || char === ']') && --depth === 0) {
            closed = !next.slice(at + 1).trim()
            break
          }
        }
        if (depth === 0) break
      }
      const candidate = /^\s*\{\s*"parts"\s*:/.test(body)
      if (closed && admit(body)) {index = end; continue}
      if (provisional && !closed && end === lines.length && body.length <= limit
        && (candidate || /^\s*\{\s*(?:"(?:p(?:a(?:r(?:t(?:s"?)?)?)?)?)?)?\s*$/.test(body))) break
      if (closed) {text.push(...lines.slice(index, end + 1)); index = end; continue}
    }
    text.push(line)
  }
  return {text: parts.length || text.length !== lines.length ? text.join('\n').trim() : value, parts}
}

// An answer to a question is shown with its question, never as a chat message.
// A presentation of retained data, never permission admission: an unknown or
// malformed object is not an answer and remains available as message data.
export function questionResponse(value: Value): boolean {
  if (!isObject(value)) return false
  try {
    if (hasKeys(value, ['inputResponse']) && isObject(value.inputResponse)) {
      const answer = value.inputResponse
      if (!hasKeys(answer, ['source', 'question', 'status', 'selected', 'text', 'labels'])
        || typeof answer.question !== 'string' || typeof answer.text !== 'string'
        || !Array.isArray(answer.selected) || !answer.selected.every(id => typeof id === 'string')
        || !Array.isArray(answer.labels) || !answer.labels.every(label => typeof label === 'string')
        || answer.labels.length !== answer.selected.length
        || !['answered', 'declined'].includes(String(answer.status))) return false
      readSurface(answer.source)
      return true
    }
    if (hasKeys(value, ['interactionResponse']) && isObject(value.interactionResponse)) {
      const answer = value.interactionResponse
      if (!hasKeys(answer, ['source', 'action'], ['values']) || !['accept', 'decline', 'cancel'].includes(String(answer.action))
        || answer.values !== undefined && (answer.action !== 'accept' || !isObject(answer.values))) return false
      readSurface(answer.source)
      return true
    }
  } catch { /* An invalid surface address is not an answer. */ }
  return false
}

// The bubble and its clipboard action share one projection, including
// surface-only messages. A surface reference is not copyable prose.
export function messageContent(value: Value, mine: boolean, provisional = false): Readonly<{
  text: string; parts: readonly Part[]; presentation?: Presentation; inline?: NonNullable<ReturnType<typeof fencedCode>>; data?: Value
}> {
  if(!mine && typeof value==='string'){
    let inline: NonNullable<ReturnType<typeof fencedCode>> | undefined
    // Even a refused response containing several interface blocks must not
    // spill their source into prose. Keep parsing bounded by the remaining text.
    for(let block=fencedCode(value,'spec',provisional);block;block=fencedCode(value,'spec',provisional)){
      inline ??= block
      value=[block.before,block.after].filter(Boolean).join('\n')
    }
    const view=inline ? {inline} : {}
    const content = contentText(value, provisional)
    return {...content, text: [content.text, ...content.parts.flatMap(part => 'text' in part ? [part.text] : [])].filter(Boolean).join('\n'), ...view}
  }
  try {
    if (!mine) {
      const presentation = readPresentation(value)
      if (presentation) return {text: presentation.presentation.flatMap(item => 'text' in item ? [item.text] : []).join('\n'), parts: [], presentation}
    }
    const content = readContent(value)
    if (content) {
      return {text: content.parts.flatMap(part => 'text' in part ? [part.text] : []).join('\n'), parts: content.parts}
    }
  } catch { /* Invalid ordinary data stays readable; a refused interface is not prose. */ }
  if(!mine && isObject(value) && 'presentation' in value)
    return {text:'This interface could not be displayed.',parts:[]}
  if(!mine && typeof value!=='string')return {text:'',parts:[],data:value}
  return {text: typeof value === 'string' ? value : JSON.stringify(value, null, 2), parts: []}
}
