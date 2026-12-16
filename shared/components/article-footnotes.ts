import footnote from 'markdown-it-footnote'
import type {articleMarkdown} from '../article-markdown.ts'

function passageLabel(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d*\.[1-9]\d*$/u.test(value)
}

export function articleFootnotes(parser: ReturnType<typeof articleMarkdown>) {
  parser.use(footnote)
  const rules = parser.renderer.rules, open = rules.footnote_open!, back = rules.footnote_anchor!
  rules.footnote_open = (tokens, i, options, env, renderer) => {
    const start = open(tokens, i, options, env, renderer), label = tokens[i]!.meta!.label
    return passageLabel(label) ? start.replace('>', ' data-passage="' + label + '">') : start
  }
  rules.footnote_caption = (tokens, i) => {
    const meta = tokens[i]!.meta!, label = passageLabel(meta.label) ? meta.label : Number(meta.id) + 1
    return (tokens[i - 1]?.type === 'footnote_ref' ? ', ' : '[') + label + (tokens[i + 1]?.type === 'footnote_ref' ? '' : ']')
  }
  // A passage has one return link. Its destination follows the reader's actual citation.
  rules.footnote_anchor = (tokens, i, options, env, renderer) =>
    tokens[i]!.meta!.subId ? '' : back(tokens, i, options, env, renderer)
}

export function linkArticleFootnotes(root: HTMLElement) {
  const doc = root.ownerDocument, groups = new Map<string, HTMLOListElement>()
  for (const [index, note] of root.querySelectorAll<HTMLLIElement>('.footnote-item').entries()) {
    const label = note.dataset.passage
    const backlink = note.querySelector<HTMLAnchorElement>('.footnote-backref')
    if (backlink) {
      backlink.textContent = label ?? String(index + 1)
      note.prepend(backlink)
    }
    if (!label) continue
    const number = label.split('.')[0]!
    const source = note.querySelector(':scope > p')
    if (!source) continue
    let passages = groups.get(number)
    if (!passages) {
      const group = doc.createElement('li'), details = doc.createElement('details'), summary = doc.createElement('summary')
      group.value = Number(number)
      group.className = 'citation-source'
      summary.append(...source.childNodes)
      passages = doc.createElement('ol')
      details.append(summary, passages)
      group.append(details)
      note.before(group)
      groups.set(number, passages)
    }
    source.remove()
    note.tabIndex = -1
    passages.append(note)
  }
  function navigate(event: MouseEvent) {
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('.footnote-ref a')
    if (!link || !root.contains(link)) return
    const note = doc.getElementById(link.hash.slice(1))
    const back = note?.querySelector<HTMLAnchorElement>('.footnote-backref')
    if (back) back.hash = link.id
    const details = note?.closest('details')
    if (details) details.open = true
  }
  root.addEventListener('click', navigate)
  const target = doc.getElementById(doc.location.hash.slice(1))
  if (target && root.contains(target) && target.matches('.footnote-item')) {
    const details = target.closest('details')
    if (details) details.open = true
    target.scrollIntoView()
  }
  return () => root.removeEventListener('click', navigate)
}
