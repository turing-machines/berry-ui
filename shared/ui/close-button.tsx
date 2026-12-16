import {Button} from './button.tsx'
import type {ButtonProps} from './contracts.ts'

/** The one small control that closes or removes what it sits on: a tab, a
 * panel, a dialog, an attachment, a quote or a query. Its label says which,
 * such as "Close notes.md" or "Remove photo.png". */
export function CloseButton(props: Pick<ButtonProps, 'label' | 'onPress' | 'disabled' | 'tabIndex'>) {
  return <Button {...props} icon="close" iconOnly />
}
