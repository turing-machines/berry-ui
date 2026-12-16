import type {ThemeStylesProps, AppearanceObserver} from '../ui/contracts.ts'
import {surfaceStyles} from '../html.ts'
import {styleVariables} from '../ui/styles.ts'
import {useLayoutEffect, useRef, useState} from 'react'
import {flushSync} from 'react-dom'

export type AppearanceFrame = {paint(): Promise<void>; release(): Promise<void>}
export type AppearancePreparation = CustomEvent<Promise<AppearanceFrame>[]>

function ready(element: HTMLElement, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      if (element.isConnected && element.dataset.appearancePending === 'true' && !signal.aborted) return
      observer.disconnect()
      signal.removeEventListener('abort', finish)
      signal.aborted ? reject(signal.reason) : resolve()
    }
    const observer = new MutationObserver(finish)
    observer.observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-appearance-pending']})
    signal.addEventListener('abort', finish, {once: true})
    finish()
  })
}

// Keep one complete frame until the documents have rendered the selected
// appearance. The browser's snapshot owns the visual commit; settings retain
// the person's latest choice, including changes during preparation.
export function usePresentedAppearance<T extends {id: string; theme: string; reducedMotion: boolean}>(value: T, onPresented?: AppearanceObserver): T {
  const [shown, setShown] = useState(value), current = useRef(value), latest = useRef(value)
  const running = useRef(false), lifetime = useRef<AbortController | undefined>(undefined)
  latest.current = value
  useLayoutEffect(() => {
    const controller = lifetime.current = new AbortController()
    return () => controller.abort(new Error('The presentation closed'))
  }, [])
  useLayoutEffect(() => {
    const same = () => current.current.id === latest.current.id && current.current.theme === latest.current.theme
      && current.current.reducedMotion === latest.current.reducedMotion
    const commit = () => {current.current = latest.current; setShown(current.current)}
    const run = async () => {
      if (running.current || same() || lifetime.current!.signal.aborted) return
      const elements = [...document.querySelectorAll<HTMLElement>('[data-appearance-pending=false]')]
        .filter(element => element.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}))
      if (!elements.length) {commit(); return}
      running.current = true
      const started = performance.now()
      let phase = 'capture'
      const preparation: Promise<AppearanceFrame>[] = [], frames: AppearanceFrame[] = []
      const cancel = new AbortController(), signal = AbortSignal.any([lifetime.current!.signal, cancel.signal, AbortSignal.timeout(30000)])
      window.dispatchEvent(new CustomEvent('berry:appearance', {detail: preparation}))
      try {
        const prepared = await Promise.allSettled(preparation)
        for (const result of prepared) if (result.status === 'fulfilled') frames.push(result.value)
        const failed = prepared.find(result => result.status === 'rejected')
        if (failed?.status === 'rejected') throw failed.reason
        signal.throwIfAborted()
        phase = 'snapshot'
        const transition = document.startViewTransition({types: ['appearance'], update: () => flushSync(commit)})
        try {
          await transition.ready
          phase = 'documents'
          do {
            signal.throwIfAborted()
            if (!same()) flushSync(commit)
            await Promise.all(elements.map(element => ready(element, signal)))
            await Promise.all(frames.map(frame => frame.paint()))
          } while (!same())
        } finally {transition.skipTransition()}
        await transition.finished
        onPresented?.('completed', performance.now() - started)
      } catch (error) {
        onPresented?.(phase, performance.now() - started, error)
        cancel.abort(new Error('The appearance could not be presented'))
        if (!lifetime.current!.signal.aborted) commit()
        // A stopped renderer cannot hold the application indefinitely. Its
        // own readiness/error state remains visible after the snapshot ends.
      } finally {
        await Promise.allSettled(frames.map(frame => frame.release()))
        running.current = false
        if (!same()) void run()
      }
    }
    void run()
  }, [value])
  return shown
}

// The document's own styles, for what the platform draws outside React Native:
// focus, menus, prose, code and scrollbars, all from the active style.
export function ThemeStyles({style}: ThemeStylesProps) {
  const {theme, color, font, scaled, focus} = style
  return <style>{`
    :root { color-scheme: ${theme}; }
    :root:active-view-transition-type(appearance)::view-transition-group(*) { animation: none; }
    :root:active-view-transition-type(appearance)::view-transition-old(root) { animation: berry-appearance 1s infinite; }
    :root:active-view-transition-type(appearance)::view-transition-new(root) { display: none; }
    @keyframes berry-appearance { from, to { opacity: 1; } }
    [data-screen] { position: absolute; inset: 0; display: flex; flex-direction: column; min-width: 0; min-height: 0;
      opacity: 0; pointer-events: none; }
    [data-screen][data-active="true"] { opacity: 1; pointer-events: auto; z-index: 1; }
    :focus-visible, [data-composer]:has(textarea:focus-visible) { outline: ${focus.width}px solid ${color.accent} !important; }
    :focus-visible { outline-offset: ${focus.offset}px; }
    [data-composer] textarea:focus-visible, [data-testid="selection-comment"] textarea:focus-visible { outline: none !important; }
    /* The composer changes height when files are picked or removed. Keep its focus paint inside those changing bounds. */
    [data-composer]:has(textarea:focus-visible) { outline-offset: -${focus.width}px; }
    dialog::backdrop { background: ${color.scrim}; }
    dialog[data-native-slots]::backdrop { clip-path: var(--berry-native-backdrop-clip); }
    .berry-menu-trigger:hover { background: ${color.ground} !important; }
    [data-testid="conversation-history"] { overflow-anchor: none; }
    ::highlight(berry-comment) { background-color: color-mix(in srgb, ${color.accent} 30%, transparent); }
    [data-preview] [data-code-theme]:has([data-selection-layer]) { min-height: ${scaled(160)}px !important; }
    .berry-prose p { margin: ${scaled(8)}px 0; }
    .berry-prose ul, .berry-prose ol { margin: ${scaled(8)}px 0; padding-left: ${scaled(24)}px; }
    .berry-prose li { margin: ${scaled(4)}px 0; }
    .berry-prose > :first-child { margin-top: 0 !important; }
    .berry-prose > :last-child { margin-bottom: 0 !important; }
    .berry-prose code { font-family: ${font.mono}; }
    .berry-prose .citation-source > details > summary { cursor: pointer; }
    .berry-prose .citation-source ol { list-style: none; }
    .berry-prose [data-passage] { padding: ${scaled(8)}px; scroll-margin-block-start: ${scaled(20)}px; }
    .berry-prose .footnote-item:target, .berry-prose .footnote-ref a:target { outline: 2px solid ${color.accent}; outline-offset: 2px; }
    [data-code-theme] .hljs-comment, [data-code-theme] .hljs-quote { color: ${color.codeComment}; }
    [data-code-theme] .hljs-keyword, [data-code-theme] .hljs-literal { color: ${color.codeKeyword}; }
    [data-code-theme] .hljs-string, [data-code-theme] .hljs-attr { color: ${color.codeString}; }
    [data-code-theme] .hljs-number, [data-code-theme] .hljs-title { color: ${color.codeNumber}; }
    [data-code-theme] .hljs-addition { color: ${color.added}; background: ${color.addedSoft}; }
    [data-code-theme] .hljs-deletion { color: ${color.removed}; background: ${color.removedSoft}; }
    [data-code-theme] [data-frontmatter] .hljs-attr { color: ${color.accent}; }
    [data-code-theme] [data-frontmatter] .hljs-meta { color: ${color.muted}; }
    :root { ${Object.entries(styleVariables(style)).map(([key, value]) => key + ':' + value).join(';')} }
    ${surfaceStyles}
  `}</style>
}
