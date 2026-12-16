import {useEffect, useMemo, useState} from 'react'
import {ScrollView, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {DocumentFrame} from './document-frame'
import {diagramDocument} from '../diagram.ts'
import {useStyle} from '../ui/style.tsx'
import {Button} from '../ui/button.tsx'
import {CopyButton} from '../ui/copy-button.tsx'
import {ActionRow} from '../ui/action-row.tsx'
import {Dialog} from '../ui/dialog.tsx'
import {randomUUID} from 'expo-crypto'

function Preview({source, dismiss}: {source: string; dismiss?: () => void}) {
  const [html, setHTML] = useState(''), [height, setHeight] = useState(280), [error, setError] = useState('')
  const channel = useMemo(randomUUID, [source])
  useEffect(() => {
    let active = true
    setHTML(''); setError('')
    void import('../generated/diagram-runtime.ts').then(({default: code}) => {
      const value = diagramDocument(source, channel, {code})
      if (active) setHTML(value)
    }).catch(() => {if (active) setError('This diagram cannot be previewed. Its complete source is available.')})
    return () => {active = false}
  }, [source, channel])
  if (error) return <Text accessibilityRole="alert">{error}</Text>
  return html ? <DocumentFrame title="Mermaid diagram" html={html} channel={channel} height={height}
    onMessage={value => {
      if (value.status === 'dismiss') {dismiss?.(); return}
      if ((value.status === 'ready' || value.status === 'error') && typeof value.height === 'number' && Number.isFinite(value.height)) setHeight(Math.max(160, Math.min(560, value.height)))
    }} onError={() => setError('This diagram cannot be previewed. Its complete source is available.')} /> : <Text>Drawing diagram…</Text>
}

export function Diagram({source, complete}: {source: string; complete: boolean}) {
  const {color, radius, scaled, font, stroke} = useStyle(), [showSource, setShowSource] = useState(false), [expanded, setExpanded] = useState(false)
  return <View style={{borderWidth: stroke(1), borderColor: color.border, borderRadius: radius(12), overflow: 'hidden', marginVertical: scaled(12)}}>
    <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingHorizontal: scaled(8)}}>
      <Text style={{flex: 1, color: color.secondary}}>Diagram</Text>
      <ActionRow density="toolbar">
        <Button label="Source" selected={showSource} onPress={() => setShowSource(!showSource)} />
        <CopyButton label="Copy diagram source" text={source} iconOnly />
        {complete && <Button label="Expand diagram" iconOnly icon="maximize" onPress={() => setExpanded(true)} />}
      </ActionRow>
    </View>
    {showSource || !complete ? <ScrollView horizontal contentContainerStyle={{padding: scaled(14)}}><Text selectable style={{fontFamily: font.mono, color: color.ink}}>{source}</Text></ScrollView> : <Preview source={source} />}
    {!complete && <Text style={{padding: scaled(14), color: color.secondary}}>The diagram will appear when the answer is complete.</Text>}
    {expanded && <Dialog title="Diagram" wide close={() => setExpanded(false)}><Preview source={source} dismiss={() => setExpanded(false)} /></Dialog>}
  </View>
}
