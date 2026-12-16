import {dirname, resolve} from 'node:path'
import {build} from 'esbuild'

// Relative imports belong to the source declaring them. Shared components use
// the application's locked React and Expo installation.
export function bundleClient(directory: string, lockfile: string, contents: string) {
  const root = dirname(resolve(directory, lockfile))
  const environment = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('EXPO_PUBLIC_')))
  return build({stdin: {contents, loader: 'tsx', resolveDir: directory}, absWorkingDir: root, jsx: 'automatic',
    nodePaths: [resolve(root, 'node_modules')], alias: {'react-native': 'react-native-web'},
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
    define: {__DEV__: 'false', global: 'globalThis', 'process.env': JSON.stringify({EXPO_OS: 'web', ...environment})},
    loader: {'.png': 'dataurl', '.ttf': 'dataurl'}, bundle: true, write: false, platform: 'browser', format: 'iife'})
}
