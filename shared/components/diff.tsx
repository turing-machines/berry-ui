import {useMemo, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {diffLines, diffPreview} from '../rendering.ts'
import {useStyle} from '../ui/style.tsx'
import {CopyButton} from '../ui/copy-button.tsx'
import {Button} from '../ui/button.tsx'
import {ActionRow} from '../ui/action-row.tsx'

export function Diff({path, before, after, embedded = false}: {path: string; before: string | null; after: string; embedded?: boolean}) {
  const {color, scaled, radius, font, type, stroke, components} = useStyle(), [expanded, setExpanded] = useState(false)
  const rows = useMemo(() => diffLines(before, after), [before, after]), preview = useMemo(() => diffPreview(rows), [rows])
  const added = rows.filter(row => row.kind === 'added').length, removed = rows.filter(row => row.kind === 'removed').length
  const folded = !embedded && (rows.length > 24 || preview.some(row => typeof row === 'number'))
  const shown = expanded || !folded ? rows : preview.slice(0, 20)
  return <View testID="file-diff" style={{minWidth: 0, borderWidth: embedded ? 0 : stroke(), borderColor: color.border, borderRadius: radius(embedded ? 0 : 12), overflow: 'hidden', backgroundColor: embedded ? undefined : color.panel}}>
    <View style={{paddingHorizontal: scaled(12), paddingVertical: scaled(8), flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: scaled(8), borderBottomWidth: stroke(1), borderColor: color.border}}>
      <Text selectable style={{flex: 1, minWidth: scaled(80), color: color.ink, ...type.bodySmall, fontFamily: font.mono}}>{path}</Text>
      {before === null && <Text style={{color: color.muted, ...type.labelSmall}}>New file</Text>}
      <Text accessibilityLabel={`${added} added lines`} style={{color: color.added, ...type.bodySmall}}>+{added}</Text>
      <Text accessibilityLabel={`${removed} removed lines`} style={{color: color.removed, ...type.bodySmall}}>−{removed}</Text>
      <ActionRow density="toolbar">
        {folded && <Button label={expanded ? 'Collapse' : 'Expand'} accessibilityLabel={expanded ? 'Collapse diff' : `Show full diff · ${rows.length} lines`}
          expanded={expanded} onPress={() => setExpanded(value => !value)} />}
        <CopyButton text={after} label={`Copy updated ${path}`} iconOnly />
      </ActionRow>
    </View>
    <ScrollView horizontal accessibilityLabel={`Diff for ${path}`} contentContainerStyle={{flexGrow: 1, paddingVertical: scaled(6)}}>
      <View style={{flexGrow: 1}}>
        {shown.map((row, index) => typeof row === 'number'
          ? <Pressable key={index} accessibilityRole="button" onPress={() => setExpanded(true)} style={{minHeight: components.control.toolbar, justifyContent: 'center', backgroundColor: color.fill, paddingVertical: scaled(6), paddingHorizontal: scaled(14)}}>
            <Text style={{color: color.muted, ...type.bodySmall}}>↕ {row} unchanged {row === 1 ? 'line' : 'lines'}</Text>
          </Pressable>
          : <View key={index} style={{flexDirection: 'row', backgroundColor: row.kind === 'added' ? color.addedSoft : row.kind === 'removed' ? color.removedSoft : undefined, minHeight: scaled(21)}}>
            <Text accessible={false} style={{userSelect: 'none', width: scaled(40), textAlign: 'right', paddingRight: scaled(6), fontFamily: font.mono, ...type.labelSmall, color: color.muted}}>{row.old ?? ''}</Text>
            <Text accessible={false} style={{userSelect: 'none', width: scaled(40), textAlign: 'right', paddingRight: scaled(10), fontFamily: font.mono, ...type.labelSmall, color: color.muted}}>{row.next ?? ''}</Text>
            <Text accessibilityLabel={row.kind} style={{userSelect: 'none', width: scaled(20), fontFamily: font.mono, ...type.bodySmall, color: row.kind === 'added' ? color.added : row.kind === 'removed' ? color.removed : color.muted}}>{row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : ' '}</Text>
            <Text selectable style={{paddingRight: scaled(14), fontFamily: font.mono, ...type.bodySmall, color: color.ink}}>{row.text.replace(/\r?\n$/, '') || ' '}</Text>
            {!row.text.endsWith('\n') && <Text style={{...type.labelSmall, color: color.muted, paddingRight: scaled(12)}}>No newline</Text>}
          </View>)}
      </View>
    </ScrollView>
    {!added && !removed && <Text style={{padding: scaled(12), ...type.bodySmall, color: color.muted}}>No changes</Text>}
  </View>
}
