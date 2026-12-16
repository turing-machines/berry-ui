import type {Icon} from '../../../host/ui/icon.ts'
import {useStyle} from '../ui/style.tsx'
import {AgentTile} from '../ui/agent-tile.tsx'

// An agent's tile in this style's theme and typeface; the sidebar gives a
// monogram its row's ink instead of its own colour.
export function AgentIcon({name, icons, size = 42, artworkSize, round = false, tint}: {name: string; icons?: readonly Icon[] | undefined; size?: number; artworkSize?: number; round?: boolean; tint?: string}) {
  const {theme, color, font, components, scaled} = useStyle()
  return <AgentTile name={name} icons={icons} theme={theme} size={scaled(size)} artworkSize={artworkSize === undefined ? undefined : scaled(artworkSize)} round={round} tint={tint} ink={tint ? color.surface : color.onAvatar}
    palette={color.avatar} {...components.agentTile}
    font={{family: font.sans, weight: font.weight.semibold}} />
}
