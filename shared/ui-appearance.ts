import {createContext, useContext, useMemo} from 'react'
import {useStyle} from './ui/style.tsx'
import type {OpenedReference} from './ui-reference.ts'
import {styleVariables} from './ui/styles.ts'
import {useScreenActive} from './ui/screen-activity.ts'

// The work a conversation shows beside itself, by the references that opened
// it. Documents in that conversation receive it as berry.ui.context/1's
// `opened`, so a card can say its work is open. Presentation only.
export const OpenedReferences = createContext<readonly OpenedReference[]>([])
export const useOpenedReferences = () => useContext(OpenedReferences)

// Client presentation context only. It carries neither grants nor authored state.
// Documents receive it as berry.ui.context/1, whose light/dark field is `scheme`.
export function useUIAppearance(inline=false, displayMode: 'inline' | 'fullscreen' = 'inline') {
  const style = useStyle(), active = useScreenActive()
  return useMemo(() => ({style: style.id, scheme: style.theme, inline, displayMode, active, variables: styleVariables(style, inline),
    avatar: style.color.avatar, components: {control: style.components.control, referenceChip: style.components.referenceChip, agentTile: style.components.agentTile, progress: style.components.progress},
    reducedMotion: style.reducedMotion}), [style, inline, displayMode, active])
}
export type UIAppearance=ReturnType<typeof useUIAppearance>
