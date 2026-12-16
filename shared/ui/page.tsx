import {forwardRef, type ReactNode} from 'react'
import {ScrollView, View, type ScrollViewProps} from 'react-native'
import {Text} from './text.tsx'
import {useStyle} from './style.tsx'
import {useBarLift} from './window-inset.tsx'
import {useContainerLayout} from '../platform/layout'

/** A page of the client: its title, what it is for and its actions over the
 * work area's ground, then its content in a centered column. A page of forms
 * keeps a reading width; a wide page gives a grid of cards room. */
export const Page = forwardRef<ScrollView, ScrollViewProps & {title: string; description?: string; actions?: ReactNode; wide?: boolean}>(function Page({
  title, description, actions, wide = false, children, ...props}, ref) {
  const {color, scaled, font, type} = useStyle(), [{width}, layout] = useContainerLayout(ref), lift = useBarLift()
  const edge = scaled(width < 600 ? 18 : 36)
  // The scrollbar's room is kept, so content never shifts when a page grows past the window.
  return <ScrollView testID="page" {...props} {...layout} keyboardShouldPersistTaps="handled" style={{flex: 1, minWidth: 0, marginTop: -lift, ...({scrollbarGutter: 'stable'} as object)}}
    contentContainerStyle={{width: '100%', maxWidth: scaled(wide ? 1040 : 808), alignSelf: 'center', padding: edge, paddingTop: edge + lift, paddingBottom: scaled(64), gap: scaled(24)}}>
    <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: scaled(12)}}>
      <View style={{gap: scaled(8), flexGrow: 1, flexBasis: scaled(240)}}>
        <Text accessibilityRole="header" style={{color: color.ink, ...type.headlineLarge, fontWeight: font.weight.bold}}>{title}</Text>
        {!!description && <Text style={{color: color.secondary, ...type.bodyLarge}}>{description}</Text>}
      </View>
      {actions}
    </View>
    {children}
  </ScrollView>
})
