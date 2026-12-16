export type Placement = 'main' | 'independent'
export type PresentationResult = Readonly<
  {status: 'presented' | 'reused'; placement: Placement}
  | {status: 'unsupported' | 'interaction-required' | 'cancelled'}
  | {status: 'failed'; message: string}
>
