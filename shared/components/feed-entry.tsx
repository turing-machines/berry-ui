import {createContext, useContext, useState, type ReactNode} from 'react'
import {Platform, View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {CopyButton} from '../ui/copy-button.tsx'
import {Controls} from '../ui/control-density.tsx'
import {useStyle} from '../ui/style.tsx'

const Alignment = createContext<'flex-start' | 'flex-end'>('flex-start')
/** The conversation edge of the enclosing entry: start for answers, end for the person's own input. */
export const useEdge = () => useContext(Alignment)

// Nested prose, cards and galleries inherit the entry's edge, including previews.
export function FeedContent({children, gap = 6}: {children: ReactNode; gap?: number}) {
  const alignItems = useContext(Alignment)
  return <View style={{width: '100%', minWidth: 0, alignItems, gap}}>{children}</View>
}

// Time and copy belong to the message under the pointer or focus, like a
// message's details in Messages; a delivery status always shows. The line
// keeps its place, so revealing it never moves the conversation.
function EntryMetadata({at, text, status, near}: {at?: number | undefined; text?: string | undefined; status?: string | undefined; near: boolean}) {
  const {color, scaled, type} = useStyle(), [focused, setFocused] = useState(false)
  const quiet = {opacity: Platform.OS !== 'web' || near || focused ? 1 : 0}
  return <View testID="message-metadata" style={{flexDirection: 'row', alignItems: 'center', gap: scaled(4), minHeight: scaled(18)}}>
    {at !== undefined && <Text testID="message-time" style={{...type.labelSmall, color: color.muted, ...quiet}}>{new Date(at).toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})}</Text>}
    {!!status && <Text style={{...type.labelSmall, color: color.muted}}>{status}</Text>}
    {!!text && <View {...{dataSet: {messageDetail: true}}} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={quiet}>
      <Controls density="toolbar"><CopyButton text={text} label="Copy message" iconOnly /></Controls>
    </View>}
  </View>
}

export function FeedEntry({mine = false, at, text, status, children}: {
  mine?: boolean; at?: number | undefined; text?: string | undefined; status?: string | undefined; children: ReactNode
}) {
  const {scaled} = useStyle(), edge = mine ? 'flex-end' : 'flex-start', [near, setNear] = useState(false)
  return <Alignment.Provider value={edge}>
    <View testID="feed-entry" {...{dataSet: {role: mine ? 'user' : 'assistant'}}} onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}
      style={{width: '100%', minWidth: 0, alignItems: edge, gap: scaled(4)}}>
      <View testID="message-content" style={{width: '100%', minWidth: 0}}>{children}</View>
      {(at !== undefined || status || text) && <EntryMetadata at={at} text={text} status={status} near={near} />}
    </View>
  </Alignment.Provider>
}
