import {documentScript} from '../generated/document-assets.ts'
import {imageScript} from '../generated/image-assets.ts'
import {archiveScript} from '../generated/archive-assets.ts'
import {modelScript} from '../generated/model-assets.ts'
import {plotScript} from '../generated/plot-assets.ts'
import {bookScript} from '../generated/book-assets.ts'
import type {DocumentScript} from '../document.ts'
import type {DocumentKind} from '../file-document.ts'

export const documentScripts: Readonly<Record<DocumentKind, string>> = {pdf: documentScript, spreadsheet: documentScript, plot: plotScript,
  image: imageScript, archive: archiveScript, model: modelScript, book: bookScript}

export async function documentRuntime(kind: DocumentKind): Promise<DocumentScript> {
  // Assets belong to this document's mount, including a scoped embedded Site.
  return {url: new URL(documentScripts[kind], document.baseURI).href}
}
