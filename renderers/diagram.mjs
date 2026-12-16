import mermaid from 'mermaid'
import {readUIContext, surfaceStyles} from '../shared/html.ts'

// One document owns its published graph, pending appearance and reading state.
// Mermaid may mutate only the offscreen drawing host. Publication is synchronous.
class Diagram {
  #input
  #output = document.getElementById('diagram')
  #status = document.getElementById('status')
  #controls = document.getElementById('controls')
  #drawing = document.createElement('div')
  #appearance
  #pending
  #rendering = false
  #revision = 0
  #graph
  #width = 640
  #height = 320
  #zoom = 1

  constructor(input) {
    this.#input = input
    this.#drawing.setAttribute('aria-hidden', 'true')
    this.#drawing.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none'
    document.body.append(this.#drawing)
    window.addEventListener('wheel', event => {
      // Hand an edge gesture to the feed once, before native scroll chaining
      // can move it without its reading owner seeing the person's intent.
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1)
      const output = this.#output, remaining = output.scrollHeight - output.clientHeight - output.scrollTop
      const consumes = output.contains(event.target) && (delta < 0 ? output.scrollTop > 0 : remaining > 1)
      if (!window.ReactNativeWebView && !event.ctrlKey && delta && Number.isFinite(delta) && !consumes) {
        event.preventDefault()
        this.#send({status: 'reading', scrollY: delta})
      } else this.#send({status: 'reading'})
    }, {passive: false})
    window.addEventListener('touchstart', () => this.#send({status: 'reading'}), {passive: true})
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) {event.preventDefault(); this.#send({status: 'dismiss'})}
    })
    document.getElementById('out').onclick = () => {this.#zoom = Math.max(0.5, this.#zoom / 1.25); this.#resize()}
    document.getElementById('in').onclick = () => {this.#zoom = Math.min(8, this.#zoom * 1.25); this.#resize()}
    document.getElementById('fit').onclick = () => {this.#zoom = 1; this.#resize(); this.#output.scrollTo(0, 0)}
    window.addEventListener('resize', () => this.#resize())
    this.#output.addEventListener('click', event => event.preventDefault())
    new MutationObserver(() => this.#present()).observe(document.documentElement, {attributes: true, attributeFilter: ['style', 'class']})
    this.#present()
  }

  #send(value) {
    const message = {channel: this.#input.channel, ...value}
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message))
    else parent.postMessage(message, '*')
  }

  #widthFit() {return Math.min(1, Math.max(0.01, (document.documentElement.clientWidth - 24) / this.#width))}

  #resize() {
    if (!this.#graph) return
    const fit = Math.min(this.#widthFit(), Math.max(0.01, (window.innerHeight - 72) / this.#height)), scale = fit * this.#zoom
    this.#graph.style.maxWidth = 'none'
    this.#graph.style.width = `${this.#width * scale}px`
    this.#graph.style.height = `${this.#height * scale}px`
    document.getElementById('zoom').textContent = `${Math.round(scale * 100)}%`
    this.#send({status: 'ready', width: this.#width + 24, height: Math.min(560, Math.max(160, this.#height * this.#widthFit() + 72))})
  }

  #present() {
    const root = document.documentElement, style = getComputedStyle(root), value = name => style.getPropertyValue('--berry-' + name).trim()
    if (!value('background')) return
    const next = {dark: root.classList.contains('dark'), font: value('font-sans'), size: value('type-bodyMedium-size'),
      color: {surface: value('background'), ink: value('foreground'), secondary: value('muted-foreground'), border: value('border'),
        accent: value('primary'), accentSoft: value('primary-container'), panel: value('surface-container')}}
    if (JSON.stringify(this.#appearance) === JSON.stringify(next)) return
    this.#appearance = next
    this.#pending = next
    void this.#draw()
  }

  async #draw() {
    if (this.#rendering) return
    this.#rendering = true
    try {
      while (this.#pending) {
        const {color, dark, font, size} = this.#pending
        this.#pending = undefined
        try {
          mermaid.initialize({startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
            maxTextSize: 32768, maxEdges: 250, theme: 'base',
            themeVariables: {darkMode: dark, background: color.surface, primaryColor: color.accentSoft,
              primaryTextColor: color.ink, primaryBorderColor: color.accent, secondaryColor: color.panel,
              tertiaryColor: color.surface, lineColor: color.secondary, textColor: color.ink,
              mainBkg: color.accentSoft, nodeBorder: color.accent, clusterBkg: color.panel, clusterBorder: color.border,
              edgeLabelBackground: color.surface, actorBkg: color.panel, actorTextColor: color.ink,
              signalColor: color.secondary, signalTextColor: color.ink, noteBkgColor: color.panel, noteTextColor: color.ink, fontFamily: font, fontSize: size},
            fontFamily: font, htmlLabels: true,
            dompurifyConfig: {ALLOWED_TAGS: ['br', 'b', 'strong', 'i', 'em', 'sub', 'sup', 'span'], ALLOWED_ATTR: []},
            secure: ['secure', 'securityLevel', 'startOnLoad', 'suppressErrorRendering', 'maxTextSize', 'maxEdges',
              'theme', 'themeCSS', 'themeVariables', 'fontFamily', 'htmlLabels', 'dompurifyConfig', 'flowchart'],
            flowchart: {useMaxWidth: true}})
          // Reusing the published SVG's id lets Mermaid remove or select it
          // during its asynchronous layout. Every drawing has its own identity.
          this.#drawing.style.width = document.documentElement.clientWidth + 'px'
          const {svg} = await mermaid.render('mermaid-diagram-' + ++this.#revision, this.#input.source, this.#drawing)
          if (this.#pending) continue
          const template = document.createElement('template')
          template.innerHTML = svg
          for (const link of template.content.querySelectorAll('a')) {link.removeAttribute('href'); link.removeAttribute('xlink:href')}
          const graph = template.content.querySelector('svg')
          if (!graph) throw Error('No diagram')
          // Read position at publication: the person may have scrolled or
          // zoomed while the next appearance was being drawn.
          const left = this.#output.scrollLeft, top = this.#output.scrollTop
          this.#output.replaceChildren(template.content)
          this.#graph = graph
          this.#width = graph.viewBox.baseVal.width || 640
          this.#height = graph.viewBox.baseVal.height || 320
          this.#status.hidden = true
          this.#controls.hidden = false
          this.#resize()
          this.#output.scrollTo(left, top)
        } catch {
          if (this.#pending) continue
          this.#graph = undefined
          this.#output.replaceChildren()
          this.#status.hidden = false
          this.#controls.hidden = true
          this.#status.textContent = 'This diagram could not be rendered. Open Source to read or copy it.'
          this.#send({status: 'error', width: 480, height: 160})
        } finally {this.#drawing.replaceChildren()}
      }
    } finally {this.#rendering = false}
  }
}

// Appearance enters through the same reader as every other Berry document.
readUIContext(surfaceStyles)
new Diagram(JSON.parse(document.getElementById('input').textContent))
