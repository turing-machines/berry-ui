import type {Berry, ContentQuery} from '../../../sdk/node/index.ts'
import type {MediaPart, RetainedPart} from '../../../adapters/content/parts.ts'

// A file to attach, with where it came from when that is known.
export type FileMedia = Readonly<{api: {history: Pick<Berry['history'], 'readFile'>}; source: ContentQuery; bytes: number; mediaType: string; filename: string}>
export type MediaSource = Readonly<{part: Exclude<MediaPart, RetainedPart> | FileMedia; release(): void}>
export type LoadedMedia = Readonly<{part: Extract<MediaSource['part'], {url: string}>; release(): void}>
export type DocumentFile = Readonly<{size: number; read(offset: number, length: number, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>>}>
export type MediaDisplayProps = Readonly<{
  viewState?: import('../document.ts').DocumentViewState | undefined
  kind: 'image' | 'audio' | 'video'; uri: string; mediaType: string
  filename?: string | undefined; thumbnail: boolean; fit: boolean; contentFit?: 'cover' | 'contain' | undefined
  autoPlay?: boolean
  onAspect?: ((aspect: number) => void) | undefined
}>

export type DocumentFrameProps = Readonly<{
  title: string; html: string; channel: string; height?: number | string; ready?: boolean; scripts?: boolean
  file?: DocumentFile
  onMessage(value: Readonly<Record<string, unknown>>, reply: (value: Record<string, unknown>) => void): void
  onError?: (() => void) | undefined
}>
