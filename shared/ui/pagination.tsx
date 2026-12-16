import {Fragment} from 'react'
import {View} from 'react-native'
import {ActionRow} from './action-row.tsx'
import {Button} from './button.tsx'
import {Text} from './text.tsx'

export const collectionPageSize = 25

/** Navigation owns no records: the caller requests only the selected page. */
export function Pagination({page, total, more, size = collectionPageSize, change, disabled = false, label = 'Pages'}: {
  page: number; size?: number; change(page: number): void; disabled?: boolean; label?: string
} & ({total: number; more?: never} | {total?: never; more: boolean})) {
  const count = total === undefined ? page + 1 : Math.max(1, Math.ceil(total / size)), current = Math.min(page, count - 1)
  const pages = total === undefined ? [] : [...new Set([0, ...Array.from({length: 5}, (_, index) => current + index - 2), count - 1])]
    .filter(value => value >= 0 && value < count).sort((left, right) => left - right)
  return <View role="navigation" aria-label={label}>
    <ActionRow density="compact">
      <Button label="First" accessibilityLabel={label + ': first page'} disabled={disabled || current === 0} onPress={() => change(0)} />
      <Button label="Previous" accessibilityLabel={label + ': previous page'} disabled={disabled || current === 0} onPress={() => change(current - 1)} />
      {pages.map((value, index) => <Fragment key={value}>
        {index > 0 && value > pages[index - 1]! + 1 && <Text>…</Text>}
        <View aria-current={value === current ? 'page' : undefined}>
          <Button label={String(value + 1)} accessibilityLabel={label + ': page ' + (value + 1)} primary={value === current}
            disabled={disabled || value === current} onPress={() => change(value)} />
        </View>
      </Fragment>)}
      <Button label="Next" accessibilityLabel={label + ': next page'} disabled={disabled || !(more ?? current < count - 1)} onPress={() => change(current + 1)} />
      {total !== undefined && <Button label="Last" accessibilityLabel={label + ': last page'} disabled={disabled || current === count - 1} onPress={() => change(count - 1)} />}
      <Text>{total === undefined ? 'Page ' + (current + 1) : total.toLocaleString() + (total === 1 ? ' item' : ' items')}</Text>
    </ActionRow>
  </View>
}
