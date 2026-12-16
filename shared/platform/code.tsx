import {memo, useLayoutEffect, useMemo, useRef, useState} from 'react'
import hljs from 'highlight.js/lib/common'
import {codeLines, codeParts, displayCode} from '../rendering.ts'
import {useStyle} from '../ui/style.tsx'
import {cssType} from '../ui/styles.ts'
import {CopyButton} from '../ui/copy-button.tsx'
import {Button} from '../ui/button.tsx'
import {ActionRow} from '../ui/action-row.tsx'
import type {CodeProps} from '../ui/contracts.ts'

// A filled block is a whole file in its viewer: unfolded, unframed, scrolling
// within the height it is given.
export const Code = memo(function Code({text, language = '', title, source, caption = true, embedded = false, fill = false, fit = false, line, endLine, firstLine = 1, navigation}: CodeProps) {
  const {color, theme, scaled, radius, font, type, components, stroke} = useStyle(), [expanded, setExpanded] = useState(false)
  const lines = useMemo(() => codeLines(displayCode(text)), [text]), framed = !embedded && !fill, folded = framed && (lines.length > 18 || text.length > 12000)
  const viewport = useRef<HTMLDivElement>(null)
  const selected = line !== undefined && line >= firstLine && line < firstLine + lines.length
  useLayoutEffect(() => {
    const node = viewport.current
    if (!node || !selected) return
    const center = () => {
      const row = node.querySelector<HTMLElement>(`[data-line="${line}"]`)
      if (row && node.clientHeight) node.scrollTop += row.getBoundingClientRect().top - node.getBoundingClientRect().top - (node.clientHeight - row.clientHeight) / 2
    }
    center()
    const resize = new ResizeObserver(center)
    resize.observe(node)
    return () => resize.disconnect()
  }, [line, firstLine, selected, text, navigation])
  const preview = !expanded && folded ? lines.slice(0, 12).map(line => line.slice(0, 1000)).join('\n') : displayCode(text)
  const parts = useMemo(() => codeParts(preview, language), [preview, language])
  const highlighted = useMemo(() => parts.map(part => {
    if (preview.length > 32768 || !part.language || !hljs.getLanguage(part.language)) return undefined
    try {return hljs.highlight(part.text, {language: part.language, ignoreIllegals: true}).value} catch {return undefined}
  }), [parts, preview.length])
  // A file's path names the source of text dragged or quoted from it.
  return <figure data-code-block="" data-source={source} data-first-line={firstLine} style={{margin: framed ? '10px 0' : 0, minWidth: 0, maxWidth: '100%', borderRadius: radius(framed ? 12 : 0), overflow: 'hidden', border: framed ? `${stroke(1)}px solid ${color.border}` : undefined, background: embedded ? undefined : color.panel, color: color.ink,
    fontFamily: font.sans, ...(fill ? {display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: 1, height: fit ? 'auto' : '100%'} : {})}}>
    {caption && <figcaption style={{display: 'flex', alignItems: 'center', justifyContent: embedded ? 'flex-end' : 'space-between', gap: scaled(8), padding: embedded ? 0 : '2px 8px 2px 14px', color: color.secondary, ...cssType(type.bodySmall), borderBottom: embedded ? undefined : `${stroke(1)}px solid ${color.border}`}}>
      {!embedded && <span style={{minWidth: 0, overflowWrap: 'anywhere'}}>{title || language || 'Plain text'}</span>}
      <ActionRow density="toolbar">
        {folded && <Button label={expanded ? 'Collapse' : 'Expand'} expanded={expanded}
          accessibilityLabel={expanded ? 'Collapse code' : lines.length > 18 ? `Show all ${lines.length} lines` : 'Show full code'} onPress={() => setExpanded(value => !value)} />}
        <CopyButton label="Copy code" text={text} />
      </ActionRow>
    </figcaption>}
    {line !== undefined && !selected && <p role="status" style={{margin: '4px 12px', color: color.secondary}}>Line {line} is outside this file.</p>}
    <div ref={viewport} tabIndex={0} role="region" aria-label={`${language || 'Plain text'} code`} data-code-theme={theme}
      style={{display: 'flex', overflow: 'auto', maxHeight: embedded ? scaled(480) : undefined, padding: embedded ? '4px 0' : '12px 0', ...cssType(components.code.text),
        ...(fill ? {flex: '1 1 auto', minHeight: 0} : {})}}>
      <div style={{display: 'flex', position: 'relative', minWidth: '100%', width: 'max-content', flexShrink: 0, alignSelf: 'flex-start'}}>
      {selected && <div data-line-highlight="" aria-hidden="true" style={{position: 'absolute', left: 0, right: 0,
        top: `calc(${line! - firstLine} * 1lh)`, height: `calc(${Math.min(endLine ?? line!, firstLine + lines.length - 1) - line! + 1} * 1lh)`,
        background: color.accentSoft, pointerEvents: 'none'}} />}
      <div aria-hidden="true" style={{position: 'sticky', left: 0, zIndex: 1, flexShrink: 0, textAlign: 'right', color: color.muted, background: color.panel, userSelect: 'none', borderRight: `${stroke(1)}px solid ${color.border}`}}>
        {(expanded || !folded ? lines : lines.slice(0, 12)).map((_, i) => <div key={i} data-line={i + firstLine}
          data-selected={line !== undefined && i + firstLine >= line && i + firstLine <= (endLine ?? line) ? '' : undefined}
          style={{padding: '0 12px', ...line !== undefined && i + firstLine >= line && i + firstLine <= (endLine ?? line) ? {color: color.accent, background: color.accentSoft} : {}}}>{i + firstLine}</div>)}
      </div>
      <pre style={{position: 'relative', margin: 0, padding: '0 14px', flexGrow: 1, flexShrink: 0, alignSelf: 'flex-start', font: 'inherit', lineHeight: 'inherit', tabSize: 2}}>
        {parts.map((part, index) => {
          const html = highlighted[index], frontmatter = part.frontmatter ? {'data-frontmatter': ''} : {}
          return html === undefined ? <code key={index} {...frontmatter}>{part.text}</code>
            : <code key={index} {...frontmatter} dangerouslySetInnerHTML={{__html: html}} />
        })}
      </pre>
      </div>
    </div>
  </figure>
})
