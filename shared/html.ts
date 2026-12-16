// JSON embedded in an HTML script element must remain data, including closing
// tags and line separators. This is neither canonical memory encoding nor HTML
// attribute escaping; the caller owns the document and its execution authority.
export function scriptValue(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

export const surfaceControls = 'button,a,label,input,select,textarea,summary,[role="button"],[role="slider"],[contenteditable]:not([contenteditable="false"]),[tabindex]'

// Receipts are not interface content. Describe the observed outcome while the
// original result stays in History. Isolated renderers execute this function's source.
export function actionFeedback(result: {refused?: string; outcome?: {status: string} | null}): string {
  if (result.refused !== undefined) return 'The runtime refused this action. Open Activity to inspect the refusal, then reopen the current interface before submitting a change.'
  if (!result.outcome) return 'Working…'
  switch (result.outcome.status) {
    case 'completed': return 'Done'
    case 'cancelled': return 'Cancelled. Check Activity for work completed before cancellation.'
    case 'deadline': return 'This took too long. Check Activity before trying again.'
    case 'unknown': return 'We could not confirm the result. Check Activity before trying again.'
    default: return 'The action failed. Open Activity and inspect the failed call before submitting the action again.'
  }
}

// Every document Berry draws scrolls with the same bars: the window itself,
// UI publications, diagrams, terminals and the frames around MCP Apps. Each
// document sets the bar colors and corner from the host style; a document's
// own scrollbar styles still win, since these selectors carry the least
// specificity. A terminal draws its own bars (xterm.js takes VS Code's), so
// they take the same size, inset, corner and colors here; incident
// 2026-10-18: a terminal showed wide, square, translucent bars of its own.
const thumb = 'background:var(--berry-scrollbar-thumb,GrayText)', hover = 'background:var(--berry-scrollbar-hover,var(--berry-scrollbar-thumb,GrayText))'
const inset = 'border:var(--berry-scrollbar-inset) solid var(--berry-scrollbar-track,transparent);border-radius:var(--berry-scrollbar-radius)'
const drawn = '.xterm-scrollable-element>.scrollbar'
export const scrollbars = '::-webkit-scrollbar{width:var(--berry-scrollbar-width);height:var(--berry-scrollbar-width)}'
  + '::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:var(--berry-scrollbar-track,transparent)}'
  + `::-webkit-scrollbar-thumb{${thumb};${inset}}::-webkit-scrollbar-thumb:hover{${hover}}`
  + '@supports not selector(::-webkit-scrollbar){:where(*){scrollbar-width:thin;scrollbar-color:var(--berry-scrollbar-thumb,auto) var(--berry-scrollbar-track,transparent)}}'
  + `${drawn}{background:var(--berry-scrollbar-track,transparent)}`
  + `${drawn}.vertical,${drawn}.vertical>.slider{width:var(--berry-scrollbar-width)!important}${drawn}.horizontal,${drawn}.horizontal>.slider{height:var(--berry-scrollbar-width)!important}`
  + `${drawn}>.slider{box-sizing:border-box;${inset};${thumb}!important}${drawn}>.slider:is(:hover,.active){${hover}!important}`

// Native selects, host action menus and catalog dropdowns share presentation.
// Their existing browser/component owners retain selection, focus and dismissal.
// Keep pseudo-element rules separate so an unsupported picker cannot discard
// the rules for ordinary menu elements.
const menuSurface = `box-sizing:border-box;background:var(--berry-background);color:var(--berry-foreground);
  border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-radius-md);box-shadow:var(--berry-shadow-md);
  font:var(--berry-font-weight-normal) var(--berry-type-bodySmall-size)/var(--berry-type-bodySmall-line) var(--berry-font-sans)`
const menuItem = ':is(select:not([multiple],[size]) option,.berry-menu-item,[data-slot=select-item],[data-slot=dropdown-menu-item])'
export const surfaceStyles = scrollbars + `
  :where(select:not([multiple],[size])){appearance:base-select}
  select::picker(select){appearance:base-select;${menuSurface};padding:var(--berry-spacing);
    min-width:anchor-size(width);max-width:calc(100vw - 4 * var(--berry-spacing));max-height:min(60vh,24rem);overflow:auto}
  :is(.berry-action-menu,[data-slot=select-content],[data-slot=dropdown-menu-content]){${menuSurface}}
  .berry-action-menu{padding:var(--berry-spacing)}
  .berry-action-menu::backdrop{background:transparent}
  select::picker-icon{color:var(--berry-muted-foreground);margin-inline-start:auto;padding-inline-start:var(--berry-spacing)}
  ${menuItem}{box-sizing:border-box;min-height:calc(7.5 * var(--berry-spacing));border-radius:var(--berry-radius-sm);
    padding-block:var(--berry-spacing);font:inherit}
  :is(select:not([multiple],[size]) option,.berry-menu-item){padding-inline:calc(2 * var(--berry-spacing));gap:calc(2 * var(--berry-spacing));border:0;background:transparent;color:inherit}
  ${menuItem}:is(:hover,:focus,[data-highlighted]){background:var(--berry-muted)}
  ${menuItem}:focus-visible{outline:var(--berry-focus-width) solid var(--berry-primary);outline-offset:calc(-1 * var(--berry-focus-width))}
  ${menuItem}:is(:disabled,[aria-disabled=true],[data-disabled]){opacity:var(--berry-opacity-disabled);cursor:default}
  select option:checked{background:var(--berry-primary-container)}
  select option::checkmark{color:var(--berry-primary)}
  select optgroup{color:var(--berry-muted-foreground);font-weight:var(--berry-font-weight-medium)}
  select optgroup option{color:var(--berry-foreground);font-weight:var(--berry-font-weight-normal)}
  @media(any-pointer:coarse){
    :is([data-control],button:not([role=checkbox]):not([role=radio]):not([role=switch]),input:not([type=radio]):not([type=checkbox]),select,textarea,[role=button],[role=tab],${menuItem}){
      min-height:var(--berry-control-touch)!important;min-width:var(--berry-control-touch)!important}
    [data-message-detail],[data-testid=message-time]{opacity:1!important}
  }
  :root[data-active=false] *, :root[data-active=false] *::before, :root[data-active=false] *::after{animation-play-state:paused!important}
`

// A hosted document may lay out before its context arrives, but cannot paint.
// Bundled documents embed this sheet before loading their JavaScript.
export const uiContextStyles = ':root:not([data-inline]){opacity:0!important}' + surfaceStyles

// How a document Berry draws takes its host's presentation: the shared bars
// first, then the colors, corners, faces, terminal colors and open work the
// host sends as berry.ui.context/1. Values are checked, never trusted as CSS.
// Every document reads it with this one reader: a served document, as the
// script below; a bundled one, as this function. Self-contained, so that its
// source is that script.
export function readUIContext(styles: string, present?: () => void | Promise<void>): void {
  if (styles) {
    const sheet = document.createElement('style')
    sheet.textContent = styles
    ;(document.head ?? document.documentElement).prepend(sheet)
  }
  let applied: string[] = []
  let generation = 0
  addEventListener('message', (event: MessageEvent) => {
    if (event.source !== parent || event.data?.protocol !== 'berry.ui.context/1') return
    const value = event.data.appearance, root = document.documentElement, opened = event.data.opened
    // Work the host shows beside the conversation, by the references that
    // opened it, so a card can say its work is open. Presentation only.
    if (Array.isArray(opened) && opened.length <= 32 && opened.every((item: any) => item && (item.kind === 'thread' || item.kind === 'execution')
      && typeof item.id === 'string' && /^[A-Za-z0-9._:/-]{1,512}$/.test(item.id)))
      root.dataset.opened = JSON.stringify(opened.map((item: any) => ({kind: item.kind, id: item.id})))
    if (!value || !['light', 'dark'].includes(value.scheme) || typeof value.inline !== 'boolean') return
    const current = ++generation, revision = event.data.revision, channel = event.data.channel
    root.style.colorScheme = value.scheme
    root.classList.toggle('dark', value.scheme === 'dark')
    root.dataset.inline = String(value.inline)
    if (typeof value.active === 'boolean') root.dataset.active = String(value.active)
    if (typeof value.style === 'string' && /^[a-z-]{1,64}$/.test(value.style)) root.dataset.style = value.style
    if (['inline', 'fullscreen'].includes(value.displayMode)) root.dataset.displayMode = value.displayMode
    // Only bounded, passive CSS values enter the document. The host resolves
    // its design once; this reader does not invent defaults or derive tokens.
    const values = value.variables
    if (values && typeof values === 'object' && !Array.isArray(values) && Object.keys(values).length <= 256) {
      const entries = Object.entries(values).filter(([key, item]) => /^--berry-[A-Za-z][A-Za-z0-9-]{0,80}$/.test(key)
        && typeof item === 'string' && item.length <= 500 && /^[#A-Za-z0-9 _",.()%+\-]+$/.test(item)
        && [...item.matchAll(/([A-Za-z-]+)\s*\(/g)].every(match => ['rgb', 'rgba', 'light-dark'].includes(match[1]!))) as [string, string][]
      for (const key of applied) root.style.removeProperty(key)
      for (const [key, item] of entries) root.style.setProperty(key, item)
      applied = entries.map(([key]) => key)
    }
    if (typeof value.reducedMotion === 'boolean') root.dataset.reducedMotion = String(value.reducedMotion)
    if (Array.isArray(value.avatar) && value.avatar.length > 0 && value.avatar.length <= 32
      && value.avatar.every((color: unknown) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)))
      root.dataset.avatar = JSON.stringify(value.avatar)
    // How the host style draws a reference chip, which a document draws with
    // the host's own component.
    const chip = value.components?.referenceChip, within = (number: unknown, low: number, high: number) => typeof number === 'number' && number >= low && number <= high
    const text = (item: any) => item && within(item.fontSize, 6, 96) && within(item.lineHeight, 6, 120)
      && (item.letterSpacing === undefined || within(item.letterSpacing, -8, 8))
      ? {fontSize: item.fontSize, lineHeight: item.lineHeight, ...item.letterSpacing === undefined ? {} : {letterSpacing: item.letterSpacing}} : undefined
    const title = text(chip?.title), detail = text(chip?.detail), shown = ['icon', 'time', 'border', 'fill'] as const
    const tile = value.components?.agentTile, progress = value.components?.progress, control = value.components?.control
    const densities = ['comfortable', 'compact', 'toolbar', 'touch'] as const
    if (title && detail && shown.every(key => typeof chip[key] === 'boolean') && within(tile?.corner, 0, 0.5) && within(tile?.lettering, 0.1, 1)
      && progress && ['ring', 'pulse'].includes(progress.appearance) && ['small', 'medium', 'large'].every(key => within(progress[key], 1, 96))
      && within(progress.stroke, 0.5, 16) && within(progress.duration, 100, 10000) && densities.every(key => within(control?.[key], 24, 160)))
      root.dataset.components = JSON.stringify({control: Object.fromEntries(densities.map(key => [key, control[key]])),
        referenceChip: {title, detail, ...Object.fromEntries(shown.map(key => [key, chip[key]]))},
        agentTile: {corner: tile.corner, lettering: tile.lettering}, progress: {appearance: progress.appearance, small: progress.small, medium: progress.medium,
          large: progress.large, stroke: progress.stroke, duration: progress.duration}})
    const rendered = present?.()
    void Promise.resolve(rendered).then(() => {
        if (current !== generation || typeof revision !== 'string' || revision.length > 128) return
        // Readiness acknowledges committed content, not a painted frame. A
        // browser may suspend animation frames outside the viewport: waiting
        // for one in a restored card kept its entire conversation hidden.
        root.dataset.appearance = revision
        parent.postMessage({protocol: 'berry.ui.ready/1', revision, channel}, '*')
      }, error => {
        if (current === generation && typeof revision === 'string' && revision.length <= 128) parent.postMessage({protocol: 'berry.ui.ready/1', revision, channel,
          error: error instanceof Error ? error.message : 'The interface could not apply its appearance'}, '*')
      })
  })
}
export const uiAppearance = `(${readUIContext.toString()})(${JSON.stringify(uiContextStyles)});`
