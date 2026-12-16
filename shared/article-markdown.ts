import MarkdownIt, {type MarkdownItOptions} from 'markdown-it'
import GithubSlugger from 'github-slugger'
import texmath from 'markdown-it-texmath'

export function articleMarkdown(preset: 'default' | 'zero' = 'default', options: MarkdownItOptions = {}) {
  return new MarkdownIt(preset, options).use(texmath, {
    delimiters: ['brackets', 'dollars'], katexOptions: {output: 'mathml', trust: false, maxSize: 20, maxExpand: 1000},
  })
}

// Both the exported contents and the on-screen destinations use the heading's visible text.
export function articleHeadings(tokens: ReturnType<InstanceType<typeof MarkdownIt>['parse']>) {
  const slugger = new GithubSlugger()
  const headings = []
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue
    const title = tokens[index + 1]?.children?.map(child => child.content).join('') ?? ''
    const id = slugger.slug(title)
    token.attrSet('id', id)
    headings.push({level: token.tag, title, id})
  }
  return headings
}
