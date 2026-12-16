import {lazy, Suspense, type ComponentProps} from 'react'

// An empty conversation needs the composer before it needs a document parser.
const Document = lazy(() => import('./article-document.tsx'))

export function Article(props: ComponentProps<typeof Document>) {
  return <Suspense fallback={null}><Document {...props} /></Suspense>
}
