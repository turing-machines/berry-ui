import {useEffect, useState} from 'react'
import {Text} from 'react-native'
import {glyphs} from '../ui/glyphs.ts'
import font from '../ui/lucide.json'
import file from '../assets/icons/lucide.ttf'

let face: FontFace | undefined
// The browser owns font loading in both the client and embedded documents.
export function Glyph({name, size, color}: {name: keyof typeof glyphs; size: number; color: string; accessible?: boolean}) {
  const [ready, setReady] = useState(() => face?.status === 'loaded')
  useEffect(() => {
    let active = true
    if (!face) {face = new FontFace('lucide', `url("${file}")`); document.fonts.add(face)}
    void face.load().then(() => {if (active) setReady(true)}, error => console.error('Icon font:', error))
    return () => {active = false}
  }, [])
  return <Text accessible={false} aria-hidden style={{fontFamily: 'lucide', fontSize: size, lineHeight: size, color,
    width: size, height: size, fontWeight: 'normal', fontStyle: 'normal', opacity: ready ? 1 : 0}}>{String.fromCodePoint(font.glyphs[glyphs[name]])}</Text>
}
