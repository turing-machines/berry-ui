import {useEffect, useRef, useState} from 'react'
import {View} from 'react-native'
import {setStringAsync} from '../platform/clipboard'
import {Button} from './button.tsx'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'

// The command owns clipboard feedback and the lifetime of an in-flight copy.
// Callers supply content and a name, never another result timer or error path.
export function CopyButton({text, label, iconOnly = false}: {text: string; label: string; iconOnly?: boolean}) {
  const {color, type, scaled} = useStyle(), [result, setResult] = useState(''), request = useRef(0)
  useEffect(() => {setResult(''); return () => {request.current++}}, [text])
  const copy = async () => {
    setResult('')
    const current = ++request.current
    let message: string
    try {message = await setStringAsync(text) ? 'Copied' : 'Could not copy. Select the text to copy it.'}
    catch {message = 'Could not copy. Select the text to copy it.'}
    if (current === request.current) setResult(message)
  }
  return <View style={{minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(4)}}>
    <Button label={label} icon="copy" iconOnly={iconOnly} onPress={() => {void copy()}} />
    {!!result && <Text role="status" accessibilityLiveRegion="polite" style={{color: color.secondary, ...type.bodySmall}}>{result}</Text>}
  </View>
}
