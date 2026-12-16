import {Image, Platform, Text, View, type TextStyle} from 'react-native'
import {useEffect, useState} from 'react'
import {usePresentationReady} from './presentation.tsx'

// An MCP Icon as a tile draws it: its data URI and the color theme it is for.
export type TileIcon = Readonly<{src: string; theme?: 'light' | 'dark'}>

type Artwork = Readonly<{x: number; y: number; extent: number}>
type ArtworkRead = {loading: Promise<Artwork>; value?: Artwork}
const artwork = new Map<string, ArtworkRead>()
// Compact lists align visible artwork, including icons with transparent or
// neutral padding. Measure the image, never the agent's name or provider.
function measureArtwork(src: string): Promise<Artwork> {
  const held = artwork.get(src)
  if (held) return held.loading
  const pending = (async () => {
    const image = document.createElement('img')
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas'), edge = 64
    canvas.width = canvas.height = edge
    const context = canvas.getContext('2d')!, scale = edge / Math.max(image.naturalWidth, image.naturalHeight)
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale
    context.drawImage(image, (edge - width) / 2, (edge - height) / 2, width, height)
    const pixels = context.getImageData(0, 0, edge, edge).data
    const borders = [32, 32 * edge, 32 * edge + edge - 1, (edge - 1) * edge + 32].map(index => pixels.slice(index * 4, index * 4 + 4))
    const background = borders[0]!
    const neutral = background[3]! > 240 && Math.max(...background.slice(0, 3)) - Math.min(...background.slice(0, 3)) <= 12
      && borders.every(pixel => pixel.every((value, channel) => Math.abs(value - background[channel]!) <= 8))
    let left = edge, top = edge, right = -1, bottom = -1
    for (let y = 0; y < edge; y++) for (let x = 0; x < edge; x++) {
      const offset = (y * edge + x) * 4
      if (pixels[offset + 3]! < 32 || neutral && [0, 1, 2].every(channel => Math.abs(pixels[offset + channel]! - background[channel]!) <= 32)) continue
      left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y)
    }
    return right < left ? {x: 0.5, y: 0.5, extent: 1}
      : {x: (left + right + 1) / (2 * edge), y: (top + bottom + 1) / (2 * edge), extent: Math.max(right - left + 1, bottom - top + 1) / edge}
  })().catch(() => ({x: 0.5, y: 0.5, extent: 1}))
  const entry: ArtworkRead = {loading: pending}
  artwork.set(src, entry)
  void pending.then(value => {entry.value = value})
  return pending
}

// An agent's own icon, like an application icon on a desktop. Without
// one, a monogram tile in its own colour, never a pale placeholder. Native
// image views cannot draw SVG, so they use a raster. The installed UI catalog
// draws its cards with this tile too: it has no style context, so its host
// passes the theme and the typeface, ink and weight of the letters.
export function AgentTile({name, icons, theme, size, artworkSize, round = false, tint, ink, font, palette, corner, lettering}: {name: string; icons?: readonly TileIcon[] | undefined
  theme: 'light' | 'dark'; size: number; artworkSize?: number | undefined; round?: boolean; tint?: string | undefined; ink: string
  palette: readonly string[]; corner: number; lettering: number
  font: Readonly<{family: string | undefined; weight: TextStyle['fontWeight']}>}) {
  const usable = icons?.filter(icon => Platform.OS === 'web' || !icon.src.startsWith('data:image/svg+xml'))
  const icon = usable?.find(icon => icon.theme === theme) ?? usable?.find(icon => !icon.theme)
  const src = icon?.src, [measured, setMeasured] = useState<{src: string; bounds: Artwork}>()
  useEffect(() => {
    if (!src || !artworkSize || Platform.OS !== 'web') return
    let active = true
    void measureArtwork(src).then(bounds => {if (active) setMeasured({src, bounds})})
    return () => {active = false}
  }, [src, artworkSize])
  const bounds = artworkSize && src ? artwork.get(src)?.value ?? (measured?.src === src ? measured.bounds : undefined) : undefined
  const ready = !src || !artworkSize || Platform.OS !== 'web' || !!bounds
  usePresentationReady(ready)
  const extent = artworkSize ? artworkSize / (bounds?.extent ?? 1) : size
  const radius = round ? extent / 2 : Math.round(extent * corner)
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toLocaleUpperCase()
  return <View testID="agent-icon" accessible={false} style={{width: size, height: size, flexShrink: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
    {icon ? <Image accessible={false} source={{uri: icon.src}} resizeMode="contain" style={{position: 'absolute', opacity: ready ? 1 : 0,
      width: extent, height: extent, left: size / 2 - extent * (bounds?.x ?? 0.5), top: size / 2 - extent * (bounds?.y ?? 0.5), borderRadius: radius}} />
    : <View accessible={false} style={{width: extent, height: extent, borderRadius: radius,
    backgroundColor: tint ?? palette[[...name].reduce((sum, letter) => sum + letter.codePointAt(0)!, 0) % palette.length],
    alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
    <Text style={{color: ink, fontSize: Math.round(extent * lettering), fontWeight: font.weight, ...(font.family ? {fontFamily: font.family} : {})}}>{initials || 'A'}</Text>
    </View>}
  </View>
}
