import type {RuntimeRef} from '../../host/ui/runtime-ref.ts'
import type {TextPart, RetainedPart, Part, Metadata} from '../../adapters/content/parts.ts'
import type {Provenance} from '../../adapters/content/annotation.ts'
import type {WorkspaceReference} from '../../host/ui/workspace-reference.ts'

export type PickedFile = Readonly<{file: Blob; filename: string; metadata?: Metadata; release?(): void}>
export type AttachmentFile = PickedFile | RetainedPart
/** Whether what is added to a draft is a file still to be read, not yet a part. */
export const picked = (item: PickedFile | Part): item is PickedFile => 'file' in item && item.file instanceof Blob
export type WorkspaceEntry = WorkspaceReference & RuntimeRef & Readonly<{directory: boolean}>
export type TransferImage = Readonly<{address: string; name?: string; provenance?: Provenance; frame?: string | undefined}>
export type Transfer = Readonly<{files: readonly PickedFile[]; entries: readonly WorkspaceEntry[]; images: readonly TransferImage[]; quotes: readonly TextPart[]}>
export type DropOperation = 'copy' | 'move' | 'link'
export type DropOffer = Readonly<{kinds: readonly ('files' | 'workspace' | 'image' | 'text')[]; operations: readonly DropOperation[];
  entries?: readonly WorkspaceEntry[]; copy: boolean}>
export type DropData = Transfer | Readonly<{token: string}>

export const emptyTransfer = (): Transfer => ({files: [], entries: [], images: [], quotes: []})
export const attachOperation = (offer: DropOffer): DropOperation | undefined =>
  offer.kinds.length && offer.operations.includes('copy') ? 'copy' : undefined
