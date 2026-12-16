import {createContext, useContext} from 'react'
import type {PreviewTarget} from '../preview.ts'

// A link in a message may lead to something this client presents itself, such
// as a site served on this runtime. It then reads as that site's name and opens
// its view in Berry; every other link opens outside.
export type LinkResolver = (href: string) => PreviewTarget | undefined

export const LinkDestinations = createContext<LinkResolver>(() => undefined)
export const useLinkDestination = (): LinkResolver => useContext(LinkDestinations)
