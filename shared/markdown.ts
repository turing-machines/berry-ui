import MarkdownIt from 'markdown-it'
import {linkHref, linkTarget} from './links.ts'

// Prose is passive content. Published UI and retained media have their own
// admission paths; Markdown cannot create either through HTML or remote images.
export const markdown = new MarkdownIt({html: false, linkify: true, breaks: true, typographer: false})
markdown.validateLink = value => linkHref(value) !== undefined
const normalizeLink = markdown.normalizeLink
markdown.normalizeLink = value => linkTarget(value)?.kind === 'file' ? value : normalizeLink(value)
const helpers = markdown.helpers
Object.assign(markdown, {helpers: {...helpers, parseLinkDestination(source: string, start: number, maximum: number) {
  const result = helpers.parseLinkDestination(source, start, maximum)
  if (!result.ok) return result
  const bracketed = source[start] === '<', raw = source.slice(start + Number(bracketed), result.pos - Number(bracketed))
  // Native separators are path data. CommonMark's backslash escapes would
  // otherwise turn a UNC authority into a different, single-rooted path.
  if (raw.startsWith('\\\\') || /^[a-z]:\\/i.test(raw)) {
    const target = linkTarget(raw)
    if (target?.kind === 'file') result.str = raw
  }
  return result
}}})

export type ProseNode = Readonly<{type: string; tag: string; content: string; info: string;
  attrs: Readonly<Record<string, string>>; children: readonly ProseNode[]; hidden: boolean; closed?: boolean}>

function nodes(tokens: readonly ReturnType<typeof markdown.parse>[number][], lines: readonly string[]): ProseNode[] {
  const result: ProseNode[] = [], stack: ProseNode[][] = [result]
  for (const token of tokens) {
    if (token.nesting === -1) {if (stack.length > 1) stack.pop(); continue}
    const children = token.children ? nodes(token.children, lines) : []
    const node = {type: token.type.replace(/_open$/, ''), tag: token.tag, content: token.content,
      info: token.info, attrs: Object.fromEntries((token.attrs ?? []).map(([key, value]) => [key, String(value)])), children, hidden: token.hidden,
      ...(token.type === 'fence' ? {closed: !!token.map && token.map[1] > token.map[0] + 1 && new RegExp(`(?:^|\\s)${token.markup[0]}{${token.markup.length},}\\s*$`).test(lines[token.map[1] - 1] ?? '')} : {})}
    stack.at(-1)!.push(node)
    if (token.nesting === 1) stack.push(children)
  }
  return result
}

export function parseProse(text: string): readonly ProseNode[] {
  // Avoid synchronous parser work on pathological giant replies. The complete
  // original remains selectable; no truncation or source rewriting occurs.
  if (text.length > 262144) return [{type: 'plain', tag: '', content: text, info: '', attrs: {}, children: [], hidden: false}]
  try {return nodes(markdown.parse(text, {}), text.split('\n'))}
  catch {return [{type: 'plain', tag: '', content: text, info: '', attrs: {}, children: [], hidden: false}]}
}
