declare module '*.png' {
  const source: import('react-native').ImageSourcePropType
  export default source
}
declare module 'brotli/decompress.js' {
  export default function decompress(bytes: Uint8Array): Uint8Array
}
declare module '*.ttf' {
  const asset: string | number
  export default asset
}
declare module 'markdown-it-texmath' {
  const plugin: import('markdown-it').PluginWithOptions<Record<string, unknown>>
  export default plugin
}
