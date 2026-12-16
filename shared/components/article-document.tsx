import {useId, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import {articleFootnotes, linkArticleFootnotes} from './article-footnotes.ts'
import {Cite} from '@citation-js/core'
import '@citation-js/plugin-bibtex'
import '@citation-js/plugin-csl'
import {articleHeadings, articleMarkdown} from '../article-markdown.ts'
import {linkTarget} from '../links.ts'
import type {DocumentScript} from '../document.ts'
import {Diagram} from '../platform/diagram'
import {ArticleFigure} from './article-figure.tsx'
import type {ArticleAsset} from '../article-assets.ts'
import type {MediaSource} from '../platform/media-contracts.ts'
import {fileFormat} from '../../../utils/file-format.ts'
import {encodeBase64} from '../../../utils/base64.ts'

const parser = articleMarkdown('default', {linkify: true})
articleFootnotes(parser)
parser.validateLink = value => value.startsWith('#') || ['web', 'email'].includes(linkTarget(value)?.kind ?? '')
const fence = parser.renderer.rules.fence!
parser.renderer.rules.fence = (tokens, index, options, env, renderer) => {
  const token = tokens[index]!, language = token.info.trim().toLowerCase()
  const format = fileFormat('figure.' + language)
  if (Array.isArray(env?.figures) && (language === 'mermaid' || format?.preview === 'plot' || format?.preview === 'model')) {
    const figure = language === 'mermaid' ? {source: token.content}
      : {part: {filename: 'figure.' + language, mediaType: format!.mediaTypes[0], raw: encodeBase64(new TextEncoder().encode(token.content))}}
    return '<div data-figure="' + (env.figures.push(figure) - 1) + '"></div>'
  }
  if (language === 'bibtex') {
    try {
      const reference = new Cite(token.content, {forceType: '@bibtex/text', target: '@csl/list+object', generateGraph: false, strict: true, maxChainLength: 10}).format('bibliography', {format: 'text', template: 'apa'})
      if (reference.trim()) return '<div class="bibliography-entry">' + parser.utils.escapeHtml(reference.trim()) + '</div><details><summary>BibTeX</summary>' + fence(tokens, index, options, env, renderer) + '</details>'
    } catch { /* An incomplete bibliographic record remains readable as source. */ }
  }
  return fence(tokens, index, options, env, renderer)
}

type Figure = {source: string} | {part: MediaSource['part']}
export default function ArticleDocument({text, loadAsset, attachments}: {text: string; loadAsset?: (name: ArticleAsset) => Promise<DocumentScript>; attachments?: readonly MediaSource['part'][]}) {
  const id = useId(), root = useRef<HTMLDivElement>(null)
  const loadDiagram = useMemo(() => loadAsset && (() => loadAsset('diagram')), [loadAsset])
  const {html, figures} = useMemo(() => {
    const env = {docId: id, figures: [] as Figure[]}
    const tokens = parser.parse(text, env)
    const headings = articleHeadings(tokens)
    const destinations = new Map(headings.map(heading => [heading.id, id + '-' + heading.id]))
    for (const token of tokens) {
      if (token.type === 'heading_open') token.attrSet('id', destinations.get(String(token.attrGet('id')))!)
      for (const child of token.children ?? []) {
        const href = child.attrGet('href')
        if (typeof href === 'string' && href.startsWith('#')) {
          try {
            const destination = destinations.get(decodeURIComponent(href.slice(1)))
            if (destination) child.attrSet('href', '#' + destination)
          } catch { /* Keep a malformed destination inert. */ }
        }
      }
    }
    return {html: parser.renderer.render(tokens, parser.options, env), figures: env.figures}
  }, [text, id])
  const [mounts, setMounts] = useState<Element[]>([])
  useLayoutEffect(() => {
    const document = root.current!
    document.innerHTML = html
    // Code spans and formatted citations contain literal text outside Markdown's link rules.
    for (const field of document.querySelectorAll('code, .bibliography-entry')) {
      if (field.closest('a') || field.childElementCount) continue
      const text = field.textContent ?? ''
      let offset = 0
      const nodes = []
      for (const match of parser.linkify.match(text) ?? []) {
        if (!match.schema || !parser.validateLink(match.url)) continue
        const anchor = field.ownerDocument.createElement('a')
        anchor.href = match.url
        anchor.textContent = match.raw
        nodes.push(text.slice(offset, match.index), anchor)
        offset = match.lastIndex
      }
      if (nodes.length) field.replaceChildren(...nodes, text.slice(offset))
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href]:not([href^="#"])')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    }
    setMounts(Array.from(document.querySelectorAll('[data-figure]')))
    return linkArticleFootnotes(document)
  }, [html])
  return <><div className="berry-prose" ref={root} />{mounts.map(node => {
    const figure = figures[Number(node.getAttribute('data-figure'))]
    if (!figure) return null
    return createPortal('source' in figure ? <Diagram source={figure.source} loadScript={loadDiagram} complete />
      : <ArticleFigure part={figure.part} loadAsset={loadAsset} />, node)
  })}{attachments?.map((part, i) => <ArticleFigure key={i} part={part} loadAsset={loadAsset} />)}</>
}
