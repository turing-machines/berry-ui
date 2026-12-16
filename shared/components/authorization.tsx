import {CollectionCard} from '../ui/collection.tsx'

export function AuthorizationCard({name}: {name: string}) {
  return <CollectionCard testID="catalog-authorization" title={name} description="Manage this connection in Connected Accounts." />
}
