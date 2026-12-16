import {readFile, readdir} from 'node:fs/promises'

export async function licenseNotices(inputs, base, extra = []) {
  const packages = new Map()
  for (const files of inputs) for (const path of Object.keys(files)) {
    const match = path.match(/^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//)
    if (match) packages.set(match[2], new URL(match[1] + '/', base))
  }
  for (const [name, directory] of extra) packages.set(name, directory)
  const notices = []
  for (const [name, directory] of [...packages].sort(([a], [b]) => a.localeCompare(b))) {
    for (const file of (await readdir(directory)).filter(file => /^(licen[sc]e|notice|copyright)([._-]|$)/i.test(file)).sort())
      notices.push(name + ' — ' + file + '\n' + await readFile(new URL(file, directory), 'utf8'))
  }
  return notices.join('\n\n')
}
