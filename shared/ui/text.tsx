import {createContext, useContext, type ComponentPropsWithRef} from 'react'
import {Platform, Text as PlatformText, TextInput as PlatformTextInput} from 'react-native'
import {useStyle} from './style.tsx'

// Every line of the client's text is set in the style's typeface and, unless
// it names a role of its own, the style's default text. The platform
// primitives name the system font and size themselves, so the outermost text
// gives the style's; nested text inherits its parent's, such as code's.
const Nested = createContext(false)
export function Text({style, tone, children, ...props}: ComponentPropsWithRef<typeof PlatformText> & {tone?: 'ink' | 'secondary' | 'muted' | 'danger'}) {
  const {color, font, components} = useStyle(), nested = useContext(Nested)
  return <PlatformText {...props} style={[nested ? undefined : {color: color.ink, ...components.text, fontWeight: font.weight.normal, ...font.sans ? {fontFamily: font.sans} : {}}, tone && {color: color[tone]}, style]}>
    <Nested.Provider value>{children}</Nested.Provider>
  </PlatformText>
}

// Refs keep the platform input's own instance type.
export type TextInput = PlatformTextInput
export function TextInput({style, ...props}: ComponentPropsWithRef<typeof PlatformTextInput>) {
  const {color, font, components} = useStyle()
  return <PlatformTextInput {...props}
    {...Platform.OS === 'web' && props.autoFocus ? {dataSet: {autofocus: true}} : {}}
    style={[{color: color.ink, ...components.input.text, fontWeight: font.weight.normal, ...font.sans ? {fontFamily: font.sans} : {}}, style]} />
}
