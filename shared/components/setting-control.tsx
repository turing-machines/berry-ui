import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {settingInput, type SettingAction, type SettingValue} from '../settings.ts'
import {SettingsChoices} from '../ui/settings.tsx'
import {TextField} from '../ui/text-field.tsx'
import {Text} from '../ui/text.tsx'
import {Controls} from '../ui/control-density.tsx'
import {Button} from '../ui/button.tsx'
import {Notice} from '../ui/notice.tsx'
import {useStyle} from '../ui/style.tsx'
import {noticeText} from '../../../adapters/http/problem.ts'

/** One editor for static screens and installed cards. Only drafts are local;
 * successful submission never substitutes for an observed saved value. */
export function SettingControl({value, act, disabled = false}: {value: SettingValue; disabled?: boolean;
  act(command: SettingAction): Promise<void>}) {
  const {scaled, color, type, font} = useStyle()
  const [draft, setDraft] = useState<{value: string; revision: string}>(), [pending, setPending] = useState<string>(), [error, setError] = useState('')
  useEffect(() => {setDraft(held => held && settingInput(value, held.value) === value.value ? undefined : held)}, [value.value, value.normalize])
  const stale = !!draft && draft.revision !== value.revision
  const perform = async (command: SettingAction) => {
    if (pending || disabled) return
    setPending(command.action); setError('')
    try {await act(command)} catch (cause) {setError(noticeText(cause))} finally {setPending(undefined)}
  }
  const blocked = disabled || !!pending || value.disabled
  const edit = (next: string) => {setError(''); setDraft({value: next, revision: draft?.revision ?? value.revision})}
  const failure = error || (value.feedback?.severity === 'error' ? value.feedback.text : '')
  const note = stale ? {severity: 'warning' as const, text: 'This setting changed elsewhere. Your edit is still here.'}
    : pending ? {severity: 'info' as const, text: pending === 'set' ? 'Saving…' : 'Working…'}
    : value.feedback ?? (value.save && !draft && !blocked && value.value ? {severity: 'info' as const, text: 'Saved'} : undefined)
  const save = value.save && value.value !== null && <Button label={value.save} primary disabled={blocked || stale || !draft || settingInput(value, draft.value) === value.value}
    onPress={() => {void perform({action: 'set', value: draft!.value, revision: draft!.revision})}} />
  return <Controls density="compact"><View testID={'setting-' + value.id} style={{gap: scaled(6), minWidth: 0}}>
    {value.value === null ? <Text style={{color: color.ink, ...type.bodyMedium, fontWeight: font.weight.medium}}>{value.label}</Text>
    : value.options ? <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(8)}}>
      <Text style={{color: color.ink, ...type.bodyMedium, fontWeight: font.weight.medium, flexGrow: 1}}>{value.label}</Text>
      <SettingsChoices value={draft?.value ?? value.value} options={value.options} disabled={blocked}
        change={next => {if (value.save) edit(next); else void perform({action: 'set', value: next, revision: value.revision})}} />
      {save}
    </View> : <View style={{flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: scaled(8)}}>
      <View style={{flexGrow: 1, flexShrink: 1, flexBasis: scaled(180), minWidth: 0}}><TextField label={value.label} accessibilityLabel={value.label} accessibilityHint={value.description}
        value={draft?.value ?? value.value} onChangeText={edit}
        error={failure || undefined} editable={!disabled && !pending} maxLength={value.maxLength} autoCapitalize="none" autoCorrect={false} /></View>
      <View style={{paddingTop: type.bodyMedium.lineHeight + scaled(6)}}>{save}</View>
    </View>
    }
    {!!failure && !!value.options && <Notice>{failure}</Notice>}
    {(!failure && note || stale || !!value.actions.length) && <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scaled(6)}}>
      {!failure && note && <View style={{flexGrow: 1, flexShrink: 1, flexBasis: scaled(180)}}><Notice severity={note.severity}>{note.text}</Notice></View>}
      {stale && <Button label="Review current value" disabled={disabled || !!pending} onPress={() => setDraft(undefined)} />}
      {value.actions.map(action => <Button key={action.id} label={action.label} disabled={disabled || !!pending || !!action.disabled}
        onPress={() => {void perform({action: action.id, revision: value.revision})}} />)}
    </View>}
  </View></Controls>
}
