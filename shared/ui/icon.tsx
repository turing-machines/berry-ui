import {Image, View} from 'react-native'
import {glyphs, type IconName} from './glyphs.ts'
import fileIcons from './file-icons.json'
import {Glyph} from '../platform/glyph'
import {useStyle} from './style.tsx'


// Controls use Lucide; files use the format owner's Material Icon Theme artwork.
// Icons are decoration: the control that holds one carries its accessible name.

// The size is the Berry design's; the style scales it with the rest.
export function Icon({name, size, color}: {name: IconName; size?: number; color: string}) {
  const {scaled, theme, components} = useStyle()
  const edge = scaled((size ?? components.icon.size) * components.icon.scaling)
  if (name === 'home') return <View testID="icon-artwork" aria-hidden style={{width: edge, height: edge,
    filter: `grayscale(1)${theme === 'dark' ? ' invert(1)' : ''}`}}>
    <Image source={require('../assets/icon.png')} accessible={false} resizeMode="contain" style={{width: '100%', height: '100%'}} />
  </View>
  if (name.startsWith('file:')) {
    const id = name.slice(5) as keyof typeof fileIcons.icons, artwork = fileIcons.icons[id]
    const uri = theme === 'light' && 'light' in artwork ? artwork.light : artwork.dark
    return <Image testID={'file-icon-' + id} source={{uri}} accessible={false} aria-hidden
      resizeMode="contain" style={{width: edge, height: edge}} />
  }
  return <Glyph name={name as keyof typeof glyphs} size={edge} color={color} accessible={false} aria-hidden />
}
