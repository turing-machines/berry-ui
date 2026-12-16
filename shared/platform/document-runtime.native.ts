import type {DocumentScript} from '../document.ts'
import type {DocumentKind} from '../file-document.ts'

export async function documentRuntime(kind: DocumentKind): Promise<DocumentScript> {
  // Adding a document kind must provide its WebView runtime at compile time;
  // an omitted renderer cannot silently select the PDF runtime.
  const loaders: Record<DocumentKind, () => Promise<{default: string}>> = {
    plot: () => import('../generated/plot-runtime.ts'),
    pdf: () => import('../generated/document-runtime.ts'), spreadsheet: () => import('../generated/document-runtime.ts'),
    archive: () => import('../generated/archive-runtime.ts'), book: () => import('../generated/book-runtime.ts'),
    model: () => import('../generated/model-runtime.ts'), image: () => import('../generated/image-runtime.ts'),
  }
  return {code: (await loaders[kind]()).default}
}
