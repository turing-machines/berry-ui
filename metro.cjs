const {createRequire} = require('node:module')
const {resolve} = require('node:path')

module.exports = (projectRoot, sources) => {
  const requireProject = createRequire(resolve(projectRoot, 'package.json'))
  const {getDefaultConfig} = requireProject('expo/metro-config')
  const config = getDefaultConfig(projectRoot), root = resolve(__dirname, '..')
  config.cacheVersion = JSON.stringify(Object.entries(process.env).filter(([name]) => name.startsWith('EXPO_PUBLIC_')).sort())
  config.watchFolders = ['runtime', 'utils', 'server', 'adapters', 'packages/ui', 'sdk', 'host/ui', 'berry-ui/shared', 'node_modules', ...sources].map(path => resolve(root, path))
  // Shared sources resolve native dependencies from the application building them.
  config.resolver.nodeModulesPaths = [resolve(projectRoot, 'node_modules'), resolve(root, 'node_modules')]
  return config
}
