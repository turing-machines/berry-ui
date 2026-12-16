import {ScreenView} from '../platform/screen'
import type {ScreenViewProps} from './contracts.ts'
import {ScreenActivity, type ScreenContent} from './screen-activity.ts'

export function Screen({active, element, children}: Omit<ScreenViewProps, 'children'> & {children: ScreenContent}) {
  return <ScreenActivity active={active}>{shown => <ScreenView active={shown} element={element}>
    {typeof children === 'function' ? children(shown) : children}
  </ScreenView>}</ScreenActivity>
}
