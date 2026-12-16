import type {IconName} from './glyphs.ts'

// One thing a person can do from a menu or a toolbar: its label, its icon and
// what it does. It may be the current choice, or unavailable now, with a
// description as a second line saying why.
export type MenuAction = Readonly<{label: string; icon: IconName; onPress(): void; disabled?: boolean; selected?: boolean; description?: string}>
