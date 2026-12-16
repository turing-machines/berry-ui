import {fileURLToPath} from 'node:url'

// Authored agent interfaces and installed renderers use the same React/UI
// dependency tree and browser resolution rules.
export const browserBuild = {
  absWorkingDir: fileURLToPath(new URL('./', import.meta.url)),
  bundle: true, write: false, minify: true, platform: 'browser', target: 'es2022', jsx: 'automatic', metafile: true,
  nodePaths: [fileURLToPath(new URL('node_modules', import.meta.url))],
  resolveExtensions: ['.web.tsx', '.tsx', '.web.ts', '.ts', '.web.jsx', '.jsx', '.web.js', '.js', '.mjs', '.json'],
  loader: {'.ttf': 'dataurl', '.png': 'dataurl'},
  alias: {
    'react-native': fileURLToPath(new URL('node_modules/react-native-web/dist/index.js', import.meta.url)),
    react: fileURLToPath(new URL('node_modules/react', import.meta.url)),
    'react-dom': fileURLToPath(new URL('node_modules/react-dom', import.meta.url)),
  },
  define: {'process.env.NODE_ENV': '"production"', 'process.env.EXPO_OS': '"web"', global: 'globalThis', __DEV__: 'false'},
}
