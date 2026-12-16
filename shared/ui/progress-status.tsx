import type {ReactNode} from 'react'
import {View} from 'react-native'
import {formatBytes} from './format-bytes.ts'
import {ActionRow} from './action-row.tsx'
import {ProgressIndicator} from './progress-indicator.tsx'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'

// Observations drive the display. Unknown work has no invented percentage;
// finishing the byte transfer does not declare the owning operation complete.
// Actions stay with that owner: mounting or closing this view starts no work.
export function ProgressStatus({label, completed, total, description, actions}: {
  label: string; completed?: number | undefined; total?: number | undefined
  description?: string | undefined; actions?: ReactNode
}) {
  const {color, scaled, type} = useStyle()
  const fraction = completed !== undefined && total !== undefined ? total ? completed / total : 1 : undefined
  const detail = completed === undefined ? '' : formatBytes(completed) + (total === undefined ? '' : ' of ' + formatBytes(total))
  return <View accessibilityLiveRegion="polite" style={{minWidth: 0, gap: scaled(6)}}>
    <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(6)}}>
      {fraction === undefined && <ProgressIndicator label={label} size="small" />}
      <Text style={{flexShrink: 1, color: color.secondary, ...type.bodySmall}}>{label}{detail ? ' · ' + detail : ''}</Text>
    </View>
    {fraction !== undefined && <ProgressIndicator label={label} value={fraction} />}
    {!!description && <Text style={{color: color.secondary, ...type.bodyMedium}}>{description}</Text>}
    {actions && <ActionRow>{actions}</ActionRow>}
  </View>
}
