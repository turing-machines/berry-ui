import {fileExtension, fileFormat, fileName, mediaFormat} from '../../utils/file-format.ts'
import {base64Bytes} from '../../utils/base64.ts'
import {formatBytes} from './ui/format-bytes.ts'
import type {MediaPart, Part} from '../../adapters/content/parts.ts'
import type {FileIconName} from './ui/glyphs.ts'
import fileIcons from './ui/file-icons.json' with {type: 'json'}

export const attachmentBytes = (part: Part): number => 'file' in part ? part.bytes : 'raw' in part
  ? Math.max(0, Math.floor(base64Bytes(part.raw))) : 0

const kinds = {
  pdf: 'PDF', document: 'Document', spreadsheet: 'Spreadsheet', presentation: 'Presentation',
  archive: 'Archive', model: '3D model', book: 'Book', database: 'Database', code: 'Code',
  text: 'Text', image: 'Image', audio: 'Audio', video: 'Video', file: 'File',
} as const
// What a file is by its name alone, as the tab of an open workspace file shows it.
export const fileIcon = (filename: string) => attachmentInfo({filename, mediaType: 'application/octet-stream'}).icon
export type AttachmentMetadata = Readonly<{mediaType: string; filename?: string; bytes?: number}>
export function attachmentInfo(part: MediaPart | AttachmentMetadata) {
  const extension = fileExtension(part.filename ?? ''), format = mediaFormat(part.mediaType, part.filename), {kind} = format
  const named = fileFormat(part.filename ?? '')
  // A name refines artwork only when it names the resolved format. Conflicting
  // specific MIME keeps its identity, just as it does when choosing a viewer.
  const artworkExtension = named === format ? extension : format.extensions[0]
  const artwork = artworkExtension && (fileIcons.extensions as Readonly<Record<string, string>>)[artworkExtension]
  const icon = `file:${artwork || fileIcons.kinds[kind]}` as FileIconName
  const size = 'file' in part || 'raw' in part ? attachmentBytes(part) : 'bytes' in part ? part.bytes : undefined
  const formatted = size === undefined ? undefined : formatBytes(size)
  const type = extension && (kind === 'file' || named?.kind === kind) ? extension.toUpperCase() : kinds[kind]
  return {label: kinds[kind], icon, kind, visual: kind === 'image' || kind === 'video', name: part.filename ? fileName(part.filename) : `${kinds[kind]} attachment`, type, size,
    details: [type, formatted].filter(Boolean).join(' · ')}
}

// A file picked, dropped or captured for a draft, before it becomes a part,
// with where it came from when that is known.
export type PendingAttachment = Readonly<{id: number; filename: string; mediaType: string; bytes: number
  index: number; status: 'reading' | 'uploading' | 'failed'; error?: string}>
