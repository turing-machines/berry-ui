import type {StyleId} from './ui/styles.ts'

export const workbenchStyles = ['explorer', 'operations', 'minimalism'] as const satisfies readonly [StyleId, ...StyleId[]]
