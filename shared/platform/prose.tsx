import {memo, useMemo, type CSSProperties, type ReactNode} from 'react'
import {parseProse, type ProseNode} from '../markdown.ts'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {Diagram} from './diagram'
import {Code} from './code'
import {Link} from './link'

export const Prose = memo(function Prose({text, embedded = false, diagrams = true}: {text: string; embedded?: boolean; diagrams?: boolean}) {
  const {color, theme, scaled, font, radius, measure, type, components, stroke} = useStyle(), tree = useMemo(() => parseProse(text), [text])
  const reading = {maxWidth: measure.textMeasure}
  const render = (items: readonly ProseNode[]): ReactNode => items.map((node, index) => {
    const children = render(node.children), key = index
    switch (node.type) {
      case 'text': return node.content
      case 'inline': return <span key={key}>{children}</span>
      case 'softbreak': case 'hardbreak': return <br key={key} />
      case 'paragraph': return node.hidden ? <span key={key}>{children}</span> : <p key={key} style={reading}>{children}</p>
      case 'heading': return <div key={key} role="heading" aria-level={Number(node.tag.slice(1))} style={{...reading, ...cssType(node.tag === 'h1' ? type.headlineMedium : node.tag === 'h2' ? type.titleLarge : type.titleSmall), fontWeight: font.weight.semibold, margin: `${scaled(18)}px 0 ${scaled(8)}px`}}>{children}</div>
      case 'strong': return <strong key={key}>{children}</strong>
      case 'em': return <em key={key}>{children}</em>
      case 's': return <s key={key}>{children}</s>
      case 'code_inline': return <code key={key} style={{background: color.fill, padding: `${scaled(2)}px ${scaled(5)}px`, borderRadius: radius(4), ...cssType(components.code.text)}}>{node.content}</code>
      case 'fence': case 'code_block': return diagrams && node.type === 'fence' && node.info.trim().split(/\s/)[0]?.toLowerCase() === 'mermaid'
        ? <Diagram key={key} source={node.content} complete={!!node.closed} /> : <Code key={key} text={node.content} language={node.info.trim().split(/\s/)[0] ?? ''} embedded={embedded} />
      case 'bullet_list': return <ul key={key} style={reading}>{children}</ul>
      case 'ordered_list': return <ol key={key} style={reading} start={Number(node.attrs.start ?? 1)}>{children}</ol>
      case 'list_item': return <li key={key}>{children}</li>
      case 'blockquote': return <blockquote key={key} style={{...reading, margin: `${scaled(12)}px 0`, paddingLeft: scaled(14), borderLeft: `${stroke(3)}px solid ${color.border}`, color: color.secondary}}>{children}</blockquote>
      case 'hr': return <hr key={key} style={{border: 0, borderTop: `${stroke(1)}px solid ${color.border}`, margin: `${scaled(18)}px 0`}} />
      case 'link': case 'image': return <Link key={key} href={node.attrs.href ?? node.attrs.src ?? ''} auto={node.info === 'auto'}>{node.type === 'image' ? node.content || 'Open image' : children}</Link>
      case 'table': return <div key={key} tabIndex={0} role="region" aria-label="Table" style={{overflowX: 'auto', margin: `${scaled(12)}px 0`}}><table style={{borderCollapse: 'collapse', width: 'max-content'}}>{children}</table></div>
      case 'thead': return <thead key={key}>{children}</thead>
      case 'tbody': return <tbody key={key}>{children}</tbody>
      case 'tr': return <tr key={key}>{children}</tr>
      case 'th': case 'td': {const style: CSSProperties = {padding: `${scaled(8)}px ${scaled(12)}px`, border: `${stroke(1)}px solid ${color.border}`, textAlign: node.attrs.style?.includes('right') ? 'right' : node.attrs.style?.includes('center') ? 'center' : 'left'}
        return node.type === 'th' ? <th key={key} scope="col" style={{...style, background: color.fill}}>{children}</th> : <td key={key} style={style}>{children}</td>}
      default: return <span key={key} style={{whiteSpace: 'pre-wrap'}}>{node.children.length ? children : node.content}</span>
    }
  })
  return <div className="berry-prose" data-prose-theme={theme} style={{fontFamily: font.sans, ...cssType(components.prose.text), color: color.ink, minWidth: 0, overflowWrap: 'anywhere', userSelect: 'text'}}>
    {render(tree)}
  </div>
})
