import {useState, type ReactNode} from 'react'
import {Text} from '../ui/text.tsx'
import {linkHref} from '../links.ts'
import {useLinkDestination} from '../react/links.ts'
import {useStyle} from '../ui/style.tsx'
import {Preview} from './preview'

export const LinkAnchors = () => null

export function Link({href, auto = false, children}: {href: string; auto?: boolean; children: ReactNode}) {
  const resolve = useLinkDestination(), {color} = useStyle(), [error, setError] = useState('')
  const safe = linkHref(href), target = safe ? resolve(safe) : undefined
  const open = () => {
    setError('')
    try {
      if (!target) throw new Error('This link is unavailable in the current view.')
      void Promise.resolve(target.open()).catch(cause => setError(cause instanceof Error ? cause.message : 'The link could not be opened.'))
    } catch (cause) {setError(cause instanceof Error ? cause.message : 'The link could not be opened.')}
  }
  return <><Preview target={target}>{show => <Text accessibilityRole={safe ? 'link' : 'text'} style={{color: safe ? color.accent : color.ink}} onPress={safe ? open : undefined}
    onLongPress={target ? show : undefined}>{auto && target ? target.title : children}</Text>}</Preview>
    {!!error && <Text accessibilityRole="alert" style={{color: color.danger}}>{error}</Text>}</>
}
