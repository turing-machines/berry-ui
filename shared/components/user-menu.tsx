import type {ReactNode} from 'react'
import {View} from 'react-native'
import {Text} from '../ui/text.tsx'
import {Icon} from '../ui/icon.tsx'
import {useStyle} from '../ui/style.tsx'
import {ActionMenu} from '../platform/action-menu'
import type {ActionMenuProps} from '../ui/contracts.ts'
import {RailItem, type Attention} from './navigation.tsx'

export function UserMenu({name, initials = '', header, groups, selected, attention, hint, viewed = () => {}}: {
  name: string; initials?: string; header?: ReactNode; groups: ActionMenuProps['groups']; selected: boolean
  attention?: Attention | undefined; hint?: string; viewed?(): void
}) {
  const {color, scaled, font, radius, type} = useStyle()
  return <View testID="account-control" style={{flexShrink: 0}}>
    <ActionMenu label="Account menu" title="Your account" header={<>
      <Text numberOfLines={1} style={{color: color.ink, ...type.bodyMedium, fontWeight: font.weight.semibold}}>{name}</Text>
      {header}
    </>} groups={groups} trigger={({anchor, expanded, open}) => <RailItem ref={anchor} popup="menu" expanded={expanded} testID="account"
      item={{id: 'account', title: '', label: 'Account menu', selected, attention, hint, open: () => {viewed(); open()},
        glyph: ink => initials ? <View style={{width: scaled(28), height: scaled(28), borderRadius: radius(14), alignItems: 'center', justifyContent: 'center', backgroundColor: ink}}>
          <Text style={{color: color.surface, ...type.labelSmall, fontWeight: font.weight.bold}}>{initials}</Text>
        </View> : <Icon name="account" size={24} color={ink} />}} />} />
  </View>
}
