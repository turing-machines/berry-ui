import type {ReactNode} from 'react'
import type {Status} from './ui/status.ts'
import type {Side} from './ui/geometry.ts'

export type PreviewOptions = Readonly<{
  header?: boolean
  scroll?: boolean
  interactive?: boolean
  width?: number
  height?: number
  viewport?: Readonly<{width: number; height: number}>
  side?: Side
}>
export type PreviewTarget = Readonly<{title: string; address: string; open(): void | Promise<void>; preview?: (close: () => void) => ReactNode
  prepare?: (signal: AbortSignal) => Promise<void>
  options?: PreviewOptions; status?: Status | undefined}>
export type PreviewProps = Readonly<{target: PreviewTarget | undefined; children: ReactNode | ((show: () => void) => ReactNode)}>
