import type {Value} from '../../runtime/memory/value.ts'

export type SiteViewProps = Readonly<{
  url: string; name: string; format?: string | undefined; inline?: boolean; initial?: Value | undefined
  failures?: ((receive: (failure: {url: string; message: string; code: number}) => void) => () => void) | undefined
  sameHost?: boolean
  form?: Readonly<Record<string, string>> | undefined
  describes?: boolean | undefined
  themed?: boolean | undefined
  connect?: ((channel: string, transport: import('./document.ts').DocumentTransport) => () => void) | undefined
  source?: import('../../host/ui/surface.ts').Surface | undefined
  onResize?: ((height: number) => void) | undefined
  inert?: boolean
  drag?: 'window' | undefined
  bridge?: ((command: unknown) => Promise<Value>) | undefined
}>
