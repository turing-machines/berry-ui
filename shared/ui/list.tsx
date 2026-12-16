import {Children, Fragment, isValidElement, type ReactNode} from 'react'
import {View} from 'react-native'
import {useStyle} from './style.tsx'

/** The list owns separators; individual items never draw a trailing rule. */
export function List({children, gap = 0}: {children: ReactNode; gap?: number}) {
  const {color, scaled, stroke} = useStyle()
  const items = Children.toArray(children)
  if (!items.length) return null
  return <View testID="separated-list" style={{minWidth: 0, flexShrink: 0, gap: scaled(gap / 2)}}>
    {items.map((child, index) => <Fragment key={isValidElement(child) ? child.key : index}>
      {index > 0 && <View testID="list-separator" style={{height: stroke(), flexShrink: 0, backgroundColor: color.border}} />}
      {child}
    </Fragment>)}
  </View>
}
