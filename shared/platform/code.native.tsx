import {memo, useEffect, useMemo, useRef, useState} from 'react'
import {ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {codeLines, displayCode} from '../rendering.ts'
import {useStyle} from '../ui/style.tsx'
import {Button} from '../ui/button.tsx'
import {CopyButton} from '../ui/copy-button.tsx'
import {ActionRow} from '../ui/action-row.tsx'
import type {CodeProps} from '../ui/contracts.ts'

export const Code = memo(function Code({text, language = '', title, caption = true, embedded = false, fill = false, fit = false, line, endLine, firstLine = 1, navigation}: CodeProps) {
  const {color, scaled, radius, type, components, stroke} = useStyle(), [expanded, setExpanded] = useState(false)
  const lines = useMemo(() => codeLines(displayCode(text)), [text]), folded = !embedded && !fill && (lines.length > 18 || text.length > 12000)
  const shown = expanded || !folded ? lines : lines.slice(0, 12).map(line => line.slice(0, 1000))
  const scroll = useRef<ScrollView>(null), [height, setHeight] = useState(0), lineHeight = Number(components.code.text.lineHeight)
  useEffect(() => {if (line !== undefined && height) scroll.current?.scrollTo({y: Math.max(0, (line - firstLine) * lineHeight - (height - lineHeight) / 2), animated: false})}, [line, firstLine, height, text, lineHeight, navigation])
  return <View style={{minWidth: 0, ...fill ? {flexGrow: fit ? 0 : 1, flexShrink: 1, minHeight: 0, ...fit ? {maxHeight: scaled(320)} : {}} : {}, backgroundColor: embedded ? undefined : color.panel, borderWidth: embedded ? 0 : stroke(), borderColor: color.border, borderRadius: radius(embedded ? 0 : 12), overflow: 'hidden', marginVertical: scaled(embedded ? 0 : 10)}}>
    {caption && <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: scaled(12), gap: scaled(8)}}>
      {!embedded && <Text style={{color: color.secondary, ...type.bodySmall, flex: 1}}>{`${title || language || 'Plain text'} · ${lines.length} lines`}</Text>}
      <ActionRow density="toolbar">
        {folded && <Button label={expanded ? 'Collapse' : 'Expand'} expanded={expanded} accessibilityLabel={expanded ? 'Collapse code' : lines.length > 18 ? `Show all ${lines.length} lines` : 'Show full code'} onPress={() => setExpanded(value => !value)} />}
        <CopyButton label="Copy code" text={text} />
      </ActionRow>
    </View>}
    <ScrollView ref={scroll} onLayout={event => setHeight(event.nativeEvent.layout.height)} style={fill ? {flexGrow: fit ? 0 : 1, flexShrink: 1} : {maxHeight: scaled(480)}}>
      <ScrollView horizontal contentContainerStyle={{minWidth: '100%'}}><View style={{paddingVertical: scaled(12), minWidth: '100%'}}>{shown.map((text, index) => <View key={index} style={{flexDirection: 'row', backgroundColor: line !== undefined && index + firstLine >= line && index + firstLine <= (endLine ?? line) ? color.accentSoft : undefined}}>
        <Text accessible={false} style={{...components.code.text, color: color.muted, paddingHorizontal: scaled(12), textAlign: 'right', minWidth: scaled(52)}}>{index + firstLine}</Text>
        <Text selectable style={{...components.code.text, color: color.ink, paddingHorizontal: scaled(12)}}>{text || ' '}</Text>
      </View>)}</View></ScrollView>
    </ScrollView>
  </View>
})
