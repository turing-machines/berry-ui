import {CollectionCard} from '../ui/collection.tsx'

export function PackageCard({name, revision}: {name: string; revision?: string}) {
  return <CollectionCard testID="catalog-package" title={name}
    description={revision ? `Revision ${revision}. Install with berry install.` : 'Manage this installation with the Berry CLI.'} />
}
