import {createContext, useContext, useEffect, useState, type ReactNode} from 'react'
import {View} from 'react-native'
import type {PreviewProps} from '../preview.ts'
import {Text} from '../ui/text.tsx'
import {Dialog} from '../ui/dialog.tsx'
import {Button} from '../ui/button.tsx'

const Scope = createContext<unknown>(undefined)
export const PreviewProvider = ({children, scope}: {children: ReactNode; scope: unknown}) => <Scope.Provider value={scope}>{children}</Scope.Provider>

export function Preview({target, children}: PreviewProps) {
  const scope = useContext(Scope), [shown, setShown] = useState(false), [error, setError] = useState('')
  const close = () => setShown(false)
  useEffect(close, [scope])
  const open = () => {
    if (!target) return
    try {void Promise.resolve(target.open()).then(close, cause => setError(cause instanceof Error ? cause.message : 'This item could not be opened.'))}
    catch (cause) {setError(cause instanceof Error ? cause.message : 'This item could not be opened.')}
  }
  return <>{typeof children === 'function' ? children(() => {setError(''); setShown(true)}) : children}
    {shown && target && <Dialog title={target.title} close={close} footer={<Button label={`Open ${target.title}`} onPress={open} />}>
      <View>{target.preview?.(close) ?? <Text>{target.title}</Text>}</View>
      {error && <Text accessibilityRole="alert">{error}</Text>}</Dialog>}</>
}
