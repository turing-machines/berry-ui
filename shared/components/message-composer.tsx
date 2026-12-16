import {useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {Platform, Pressable, ScrollView, View, type TextStyle} from 'react-native'
import {Text, TextInput} from '../ui/text.tsx'
import {useStyle} from '../ui/style.tsx'
import {Button} from '../ui/button.tsx'
import {QuoteBubble} from './quote-bubble.tsx'
import type {Part} from '../../../adapters/content/parts.ts'

type Draft = Readonly<{text: string; parts: readonly Part[]}>
type Suggestion = Readonly<{id: string; label: string; title?: string; description?: string | undefined; content?: ReactNode; choose(): void}>

// Drafts and accepted sends belong to the caller; every composer shares these
// controls, keyboard behavior, attachment placement and focus lifetime.
export function MessageComposer({identity, draft, active = true, autoFocus = true, onFocus, editable = true,
  edit, send, stop, attach, remove, notice, error, unsupported, attachments, suggestions = [], suggestionsLabel = 'Suggestions', emptySuggestions}: {
  identity?: string | undefined; draft: Draft; active?: boolean; autoFocus?: boolean; onFocus?: (() => void) | undefined
  editable?: boolean
  edit(draft: Draft): void; send(): void; stop?: (() => void) | 'pending'; attach?: () => void | Promise<void>; remove?: (index: number) => void
  notice?: string | undefined; error?: string | undefined; unsupported?: string | undefined; attachments?: ReactNode
  suggestions?: readonly Suggestion[]; suggestionsLabel?: string; emptySuggestions?: string | undefined
}) {
  const {color, scaled, radius, shadow, type, stroke, components} = useStyle()
  const [picking, setPicking] = useState(false), [highlight, setHighlight] = useState(0), [dismissed, setDismissed] = useState<string>()
  const input = useRef<TextInput>(null), selectedRow = useRef<View>(null), suggestionsId = useId()
  const hasContent = !!draft.text.trim() || draft.parts.length > 0
  const sendable = editable && hasContent
  const selected = Math.min(highlight, Math.max(0, suggestions.length - 1)), choiceIds = suggestions.map(item => item.id).join(',')
  const choosing = editable && dismissed !== identity + ':' + draft.text
  useLayoutEffect(() => {
    if (!autoFocus || !active || !editable) return
    if (Platform.OS === 'web') (input.current as unknown as HTMLElement | null)?.focus({preventScroll: true})
    else input.current?.focus()
  }, [identity, active, editable, autoFocus])
  useEffect(() => {
    if (Platform.OS === 'web') (selectedRow.current as unknown as HTMLElement | null)?.scrollIntoView({block: 'nearest', inline: 'nearest'})
  }, [selected, choiceIds])
  const choose = (item: Suggestion) => {item.choose(); setHighlight(0); input.current?.focus()}
  const pick = async () => {setPicking(true); try {await attach?.()} finally {setPicking(false)}}
  return <View style={{width: '100%', alignItems: 'center', pointerEvents: 'box-none'}}>
    {/* Quotes drafted for the message show as the bubbles it answers, the last overlapped by the composer. */}
    {draft.parts.some(part => 'text' in part) && <View testID="draft-quotes" style={{ width: '100%', maxWidth: scaled(760), paddingHorizontal: scaled(14), gap: scaled(14) }}>
      {draft.parts.map((part, index) => 'text' in part && <QuoteBubble key={index} text={part.text} align="flex-start" remove={editable && remove ? () => remove(index) : undefined} />)}
    </View>}
    <View {...{dataSet: {composer: ''}}} style={{ width: '100%', maxWidth: scaled(760), backgroundColor: color.surface, borderWidth: stroke(1), borderColor: color.border, borderRadius: radius(18),
      paddingHorizontal: scaled(10), paddingVertical: scaled(7), gap: scaled(6), boxShadow: shadow(5, 16), zIndex: 1 }}>
      {!!notice && <View style={{padding: scaled(8)}}>
        <Text accessibilityRole="alert" style={{color: color.secondary, ...type.bodyMedium}}>{notice}</Text>
      </View>}
      {/* Draft and sent files open through the same workspace-owned viewer.
          Strip indices include non-media Parts; viewer indices count only files. */}
      {attachments}
      {(!!emptySuggestions || !!suggestions.length) && choosing && <ScrollView nativeID={suggestionsId} accessibilityRole="list"
        {...(Platform.OS === 'web' ? {role: 'listbox'} as Record<string, unknown> : {})} accessibilityLabel={suggestionsLabel} keyboardShouldPersistTaps="handled"
        style={{maxHeight: scaled(260)}} contentContainerStyle={{gap: scaled(2), padding: scaled(4)}}>
        {suggestions.map((suggestion, index) => {
          const title = suggestion.title
          return <Pressable key={suggestion.id} nativeID={`${suggestionsId}-${suggestion.id}`} tabIndex={-1} ref={index === selected ? selectedRow : undefined} role="option"
            accessibilityLabel={suggestion.label} aria-selected={index === selected}
            style={({pressed}) => ({borderRadius: radius(8), minHeight: components.control.comfortable, justifyContent: 'center',
              backgroundColor: pressed || index === selected ? color.border : 'transparent'})} onPress={() => choose(suggestion)}>
            {suggestion.content ?? <View style={{padding: scaled(8)}}><Text style={{color: color.ink, ...type.bodyMedium}}>{title}</Text>
              {!!suggestion.description && <Text numberOfLines={2} style={{color: color.muted, ...type.bodySmall}}>{suggestion.description}</Text>}</View>}
          </Pressable>
        })}
        {!suggestions.length && <Text style={{color: color.muted, ...type.bodyMedium}}>{emptySuggestions}</Text>}
      </ScrollView>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: scaled(6) }}>
        {attach && <Button label="Attach files" icon="add" iconOnly onPress={() => {void pick()}} disabled={!editable || picking} />}
        <TextInput ref={input} accessibilityLabel="Message" editable={editable} multiline value={draft.text} onFocus={onFocus}
          {...(Platform.OS === 'web' && (!!emptySuggestions || suggestions.length) && choosing ? {'aria-autocomplete': 'list', 'aria-controls': suggestionsId,
            'aria-activedescendant': suggestions[selected] ? `${suggestionsId}-${suggestions[selected]!.id}` : undefined} as const : {})}
          onChangeText={text => {setHighlight(0); setDismissed(undefined); edit({ ...draft, text })}}
          onKeyPress={event => {
            const key = event.nativeEvent as { key?: string; shiftKey?: boolean; isComposing?: boolean }
            if (Platform.OS === 'web' && key.key === 'Escape' && choosing && (!!emptySuggestions || suggestions.length)) {event.preventDefault(); setDismissed(identity + ':' + draft.text); return}
            if (Platform.OS === 'web' && choosing && suggestions.length && !key.isComposing) {
              if (key.key === 'ArrowDown' || key.key === 'ArrowUp') {
                event.preventDefault()
                setHighlight((selected + (key.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length)
                return
              }
              if (key.key === 'Enter' && !key.shiftKey) {event.preventDefault(); choose(suggestions[selected]!); return}
            }
            if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey && !key.isComposing) { event.preventDefault(); if (sendable) send() }
          }} placeholder="Message" placeholderTextColor={color.muted}
          style={[{ flex: 1, minWidth: 0, minHeight: components.control.comfortable, maxHeight: scaled(148), ...type.bodyLarge, color: color.ink, paddingHorizontal: scaled(8), paddingVertical: scaled(11), backgroundColor: 'transparent' },
            Platform.OS === 'web' ? { fieldSizing: 'content' } as TextStyle : {}]} />
        {stop && <Button label={stop === 'pending' ? 'Stopping…' : 'Stop response'} icon="stop" iconOnly primary disabled={stop === 'pending'} onPress={() => {if (typeof stop === 'function') stop()}} />}
        {/* Send appears with something to send, as in Messages. */}
        {hasContent && <Button label="Send" icon="send" iconOnly primary disabled={!sendable} onPress={send} />}
      </View>
      {!!unsupported && <Text accessibilityRole="alert" style={{color: color.danger, ...type.bodyMedium, paddingHorizontal: scaled(8)}}>{unsupported}</Text>}
      {!!error && <Text accessibilityRole="alert" style={{ color: color.danger, ...type.bodyMedium }}>{error}</Text>}
    </View>
  </View>
}
