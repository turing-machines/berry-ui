export function buildComponentPackage(root: string, stage: string, entries: Readonly<Record<string, string>>,
  identities: Record<string, string>, files: readonly string[]): Promise<Record<string, unknown>>
