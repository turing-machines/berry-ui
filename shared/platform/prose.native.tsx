import {memo, useMemo, type ReactNode} from 'react'
import {ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {parseProse, type ProseNode} from '../markdown.ts'
import {useStyle} from '../ui/style.tsx'
import {Diagram} from './diagram'
import {Code} from './code'
import {Link} from './link'

export const Prose = memo(function Prose({text, embedded = false, diagrams = true}: {text: string; embedded?: boolean; diagrams?: boolean}) {
  const {color, scaled, font, measure, type, components, stroke} = useStyle(), tree = useMemo(() => parseProse(text), [text])
  const style = {...components.prose.text, color: color.ink, maxWidth: measure.textMeasure}
  const render = (items: readonly ProseNode[]): ReactNode => items.map((node, index) => {
    const children = render(node.children), key = index
    switch (node.type) {
      case 'text': return node.content
      case 'softbreak': case 'hardbreak': return '\n'
      case 'inline': return <Text key={key} selectable style={style}>{children}</Text>
      case 'paragraph': return <Text key={key} selectable style={[style, {marginVertical: scaled(node.hidden ? 0 : 5)}]}>{children}</Text>
      case 'heading': return <Text key={key} accessibilityRole="header" selectable style={[style, {...node.tag === 'h1' ? type.headlineMedium : node.tag === 'h2' ? type.titleLarge : type.titleSmall, fontWeight: font.weight.semibold, marginTop: scaled(16), marginBottom: scaled(8)}]}>{children}</Text>
      case 'strong': case 'em': case 's': return <Text key={key} style={{fontWeight: node.type === 'strong' ? font.weight.bold : font.weight.normal, fontStyle: node.type === 'em' ? 'italic' : 'normal', textDecorationLine: node.type === 's' ? 'line-through' : 'none'}}>{children}</Text>
      case 'code_inline': return <Text key={key} style={{fontFamily: font.mono, backgroundColor: color.fill}}>{node.content}</Text>
      case 'fence': case 'code_block': return diagrams && node.type === 'fence' && node.info.trim().split(/\s/)[0]?.toLowerCase() === 'mermaid'
        ? <Diagram key={key} source={node.content} complete={!!node.closed} /> : <Code key={key} text={node.content} language={node.info.trim().split(/\s/)[0] ?? ''} embedded={embedded} />
      case 'bullet_list': case 'ordered_list': return <View key={key} style={{gap: scaled(6), marginVertical: scaled(6)}}>{node.children.map((item, at) => <View key={at} style={{flexDirection: 'row', gap: scaled(10), paddingLeft: scaled(6)}}>
        <Text style={style}>{node.type === 'bullet_list' ? '•' : `${Number(node.attrs.start ?? 1) + at}.`}</Text><View style={{flex: 1, minWidth: 0}}>{render(item.children)}</View>
      </View>)}</View>
      case 'blockquote': return <View key={key} style={{paddingLeft: scaled(12), borderLeftWidth: stroke(3), borderColor: color.border, marginVertical: scaled(8)}}>{children}</View>
      case 'hr': return <View key={key} style={{borderTopWidth: stroke(1), borderColor: color.border, marginVertical: scaled(12)}} />
      case 'link': case 'image': return <Link key={key} href={node.attrs.href ?? node.attrs.src ?? ''} auto={node.info === 'auto'}>{node.type === 'image' ? node.content || 'Open image' : children}</Link>
      case 'table': return <ScrollView key={key} horizontal accessibilityLabel="Table" style={{marginVertical: scaled(10)}}><View>{children}</View></ScrollView>
      case 'thead': case 'tbody': return <View key={key}>{children}</View>
      case 'tr': return <View key={key} style={{flexDirection: 'row'}}>{children}</View>
      case 'th': case 'td': return <View key={key} style={{width: scaled(180), padding: scaled(10), borderWidth: stroke(1), borderColor: color.border, backgroundColor: node.type === 'th' ? color.fill : undefined}}><Text selectable style={style}>{children}</Text></View>
      default: return <Text key={key} selectable style={style}>{node.children.length ? children : node.content}</Text>
    }
  })
  return <View style={{minWidth: 0}}>{render(tree)}</View>
})
