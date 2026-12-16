// Generates offline file artwork from Material Icon Theme (MIT), using Berry's
// format inventory. No consumer owns another extension list or asset resolver.
// npm run workload -- node berry-ui/shared/scripts/file-icons.mjs <extracted package>
import {copyFile, readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import sharp from 'sharp'
import {fileFormats} from '../../../utils/file-format.ts'

const source = process.argv[2]
if (!source) throw new Error('Name the extracted material-icon-theme package directory')
const vendor = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'))
if (vendor.name !== 'material-icon-theme') throw new Error('Expected Material Icon Theme')
const theme = JSON.parse(await readFile(join(source, 'dist/material-icons.json'), 'utf8'))
const kinds = {pdf: 'pdf', document: 'document', spreadsheet: 'table', presentation: 'powerpoint', archive: 'zip',
  model: '3d', book: 'epub', database: 'database', code: 'document', text: 'document', image: 'image', audio: 'audio', video: 'video', file: 'file'}
const extensions = Object.fromEntries(fileFormats.flatMap(format => format.extensions.map(extension =>
  // The vendor treats .key as a credential. Berry's registered format is an
  // Apple Keynote presentation; its format identity wins over that association.
  [extension, format.mediaTypes.includes('application/vnd.apple.keynote') ? kinds.presentation
    : theme.fileExtensions[extension] ?? kinds[format.kind]])))
const icons = {}
for (const name of [...new Set([...Object.values(kinds), ...Object.values(extensions)])].sort()) {
  const image = async id => {
    const path = theme.iconDefinitions[id]?.iconPath
    if (!path) throw new Error('Material Icon Theme has no artwork for ' + id)
    // PNG keeps the same vendor artwork on the web and native image renderers.
    const bytes = await sharp(join(source, 'dist', path), {density: 432}).resize(96, 96).png().toBuffer()
    return 'data:image/png;base64,' + bytes.toString('base64')
  }
  const light = name + '_light'
  icons[name] = {dark: await image(name), ...theme.iconDefinitions[light] ? {light: await image(light)} : {}}
}
await writeFile(new URL('../ui/file-icons.json', import.meta.url), JSON.stringify({source: vendor.name, version: vendor.version, kinds, extensions, icons}) + '\n')
await copyFile(join(source, 'LICENSE'), new URL('../assets/icons/MATERIAL-LICENSE', import.meta.url))
console.log(`Prepared ${Object.keys(icons).length} file icons for ${Object.keys(extensions).length} extensions from ${vendor.name} ${vendor.version}`)
