import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseProse, type ProseNode} from '../shared/markdown.ts'
import {linkHref, linkTarget} from '../shared/links.ts'
import {diagramDocument, diagramLimit} from '../shared/diagram.ts'

const all = (nodes: readonly ProseNode[]): ProseNode[] => nodes.flatMap(node => [node, ...all(node.children)])
test('prose retains code and tables while HTML, unsafe URLs and unknown fences stay inert', () => {
  const code = 'const value = "<script>"\n'
  const nodes = all(parseProse(`# Heading\n\n- **First**\n- Second\n\n\`\`\`js\n${code}\`\`\`\n\n| Name | Value |\n| --- | ---: |\n| A | 7 |\n\n<script>alert(1)</script>\n\n[unsafe](javascript:alert(1))\n\n\`\`\`unknown\nplain\n\`\`\``))
  for (const type of ['heading', 'bullet_list', 'strong', 'table', 'th', 'td']) assert.ok(nodes.some(node => node.type === type), type)
  assert.equal(nodes.find(node => node.type === 'fence')!.content, code)
  assert.ok(!nodes.some(node => node.type.startsWith('html')))
  assert.ok(nodes.some(node => node.type === 'text' && node.content.includes('<script>')))
  assert.ok(!nodes.some(node => node.type === 'link'))
  for (const link of ['javascript:alert(1)', 'data:text/html,hi', 'file://server/', 'https://user:password@example.test', '/bad%00path', '//other.host/file']) assert.equal(linkHref(link), undefined)
  assert.equal(linkHref('https://example.test/path'), 'https://example.test/path')
  assert.equal(linkHref('mailto:hello@example.test'), 'mailto:hello@example.test')
  assert.deepEqual(linkTarget('mailto:hello%2Bteam@example.test?subject=Meeting'),
    {kind: 'email', href: 'mailto:hello%2Bteam@example.test?subject=Meeting', address: 'hello+team@example.test'})
  for (const href of ['mailto:', 'mailto:bad%0Aaddress@example.test', 'mailto:%FF@example.test']) assert.equal(linkTarget(href), undefined)
})

test('Markdown filesystem citations and Berry destinations keep their clickable labels and exact line targets', () => {
  for (const [href, path, line, endLine] of [
    ['/home/developer/project/runtime/history/state.ts:219', '/home/developer/project/runtime/history/state.ts', 219, undefined],
    ['file:///home/me/a%20b.md#L42-L45', '/home/me/a b.md', 42, 45],
    ['C:/Project/file.ts:10:5', 'C:/Project/file.ts', 10, undefined],
    ['./src/file.ts#L8', './src/file.ts', 8, undefined],
    ['notes.md', 'notes.md', undefined, undefined],
    ['notes.md:12', 'notes.md', 12, undefined],
    ['file:///work/a%23b%3Fc.md#L12', '/work/a#b?c.md', 12, undefined],
    ['file://wsl.localhost/Ubuntu/home/me/file.ts#L12', '//wsl.localhost/Ubuntu/home/me/file.ts', 12, undefined],
    ['file://server/share/a%20b.md:8', '//server/share/a b.md', 8, undefined],
    ['\\\\wsl$\\Ubuntu\\home\\me\\file.ts:12', '//wsl$/Ubuntu/home/me/file.ts', 12, undefined],
    ['~/project/file.ts:3', '~/project/file.ts', 3, undefined],
  ] as const) {
    assert.deepEqual(linkTarget(href), {kind: 'file', path, ...line === undefined ? {} : {line}, ...endLine === undefined ? {} : {endLine}})
    const parsed = all(parseProse(`[Source](<${href}>)`)).find(node => node.type === 'link')
    assert.ok(parsed, href)
    assert.equal(parsed.children[0]?.content, 'Source')
    assert.deepEqual(linkTarget(parsed.attrs.href!), linkTarget(href))
  }
})

test('partial fences and oversized prose preserve the original text', () => {
  assert.equal(all(parseProse('```js\nconst a =')).find(node => node.type === 'fence')!.content, 'const a =')
  const text = 'plain '.repeat(50000)
  const nodes = parseProse(text)
  assert.equal(nodes.length, 1); assert.equal(nodes[0]!.content, text)
})

test('Mermaid previews wait for a closing fence without rewriting the source', () => {
  const source = 'flowchart LR\n  A[Incoming message] --> B[Human review]\n'
  for (const marker of ['```', '~~~~']) {
    const open = all(parseProse(marker + 'mermaid\n' + source)).find(node => node.type === 'fence')!
    assert.equal(open.closed, false)
    const closed = all(parseProse(marker + 'mermaid\n' + source + marker)).find(node => node.type === 'fence')!
    assert.equal(closed.closed, true)
    assert.equal(closed.content, source)
  }
  assert.equal(all(parseProse('> ```mermaid\n> flowchart LR\n> A-->B\n> ```')).find(node => node.type === 'fence')!.closed, true)
})

test('diagram documents contain original inert input and deny external resources', async () => {
  const source = 'flowchart TD\n A["</script><script>window.bad=true</script>"] --> B'
  const html = diagramDocument(source, 'controlled-channel', {url: 'https://example.test/diagram.js'})
  const input = html.match(/<script id="input" type="application\/json">(.*?)<\/script>/s)![1]!
  assert.deepEqual(JSON.parse(input), {source, channel: 'controlled-channel'})
  assert.ok(!input.includes('<'))
  assert.ok(html.includes("default-src 'none'"))
  assert.ok(html.includes("form-action 'none'"))
  assert.ok(html.includes('src="https://example.test/diagram.js"'))
  // The diagram scrolls with the host's bars in the host's colors.
  // The diagram's runtime reads the host's appearance, bars included, as every
  // Berry document does; the document runs no inline script of its own.
  assert.ok((await import('../shared/generated/diagram-runtime.ts')).default.includes('berry.ui.context/1'))
  assert.equal(html.match(/<script nonce/g)!.length, 1)
  assert.throws(() => diagramDocument('x'.repeat(diagramLimit + 1), 'large', {code: ''}), /too large/)
})
