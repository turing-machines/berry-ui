import createIconSet from '@expo/vector-icons/createIconSet'
import {glyphs} from '../ui/glyphs.ts'
import font from '../ui/lucide.json'
import file from '../assets/icons/lucide.ttf'

export const Glyph = createIconSet(Object.fromEntries(Object.entries(glyphs).map(([name, glyph]) => [name, font.glyphs[glyph]])) as Record<keyof typeof glyphs, number>, 'lucide', file)
