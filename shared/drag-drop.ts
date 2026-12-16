import {emptyTransfer, type DropData, type DropOffer, type DropOperation, type Transfer} from './transfer.ts'

const transferType = 'application/x-berry-transfer'
const fields = 'input,textarea,[contenteditable="true"]'
const lifetime = 300000
type Point = Readonly<{x: number; y: number}>
export type DragOrigin = Readonly<{element?: Element; range?: Range}>
export type DropTarget = Readonly<{
  accepts(offer: DropOffer, point: Point): DropOperation | undefined
  drop(data: DropData, operation: DropOperation, origin: DragOrigin): void
  hover?(operation: DropOperation | undefined): void
  dragging?(active: boolean): void
  error?(error: unknown): void
  paste?(event: ClipboardEvent, copied: Readonly<{text: string; range: Range}> | undefined): void
}>

/** One document owns targeting and one short-lived internal transfer. A MIME
 * marker names a token, never a resource capability or an arbitrary file path. */
export class DragDrop {
  readonly #document: Document
  readonly #targets = new Map<Element, DropTarget>()
  #hovered: DropTarget | undefined
  #origin: DragOrigin = {}
  #copied: Readonly<{text: string; range: Range}> | undefined
  #held: {token: string; transfer: Transfer; operations: readonly DropOperation[]; expires: number} | undefined
  #remove: (() => void) | undefined
  #active = false
  #timer: ReturnType<typeof setTimeout> | undefined
  constructor(document: Document) {this.#document = document}

  register(element: Element, target: DropTarget): () => void {
    if (this.#targets.has(element)) throw new Error('This element already owns a drop target')
    this.#targets.set(element, target)
    target.dragging?.(this.#active)
    this.#listen()
    return () => {
      this.#targets.delete(element)
      target.dragging?.(false)
      if (this.#hovered === target) this.#hover(undefined)
      if (!this.#targets.size) {this.#end(); this.#remove?.(); this.#remove = undefined; this.#held = undefined}
    }
  }
  source(element: HTMLElement, transfer: Transfer, operations: readonly DropOperation[]): () => void {
    element.draggable = true
    let token: string | undefined
    const start = (event: DragEvent) => {
      if (!event.dataTransfer) return
      token = crypto.randomUUID()
      this.#held = {token, transfer, operations, expires: Date.now() + lifetime}
      this.#active = true
      for (const target of this.#targets.values()) target.dragging?.(true)
      clearTimeout(this.#timer)
      this.#timer = setTimeout(() => {this.#held = undefined; this.#end()}, lifetime)
      event.dataTransfer.setData(transferType, token)
      const copy = operations.includes('copy'), move = operations.includes('move'), link = operations.includes('link')
      event.dataTransfer.effectAllowed = copy ? move ? link ? 'all' : 'copyMove' : link ? 'copyLink' : 'copy'
        : move ? link ? 'linkMove' : 'move' : link ? 'link' : 'none'
    }
    element.addEventListener('dragstart', start)
    return () => {
      element.removeEventListener('dragstart', start); element.draggable = false
      if (token && this.#held?.token === token) {this.#held = undefined; this.#end()}
    }
  }
  claim(token: string, operation: DropOperation): Transfer {
    const held = this.#held
    if (!held || held.token !== token || held.expires < Date.now()) throw new Error('This drag has ended. Drag the item again.')
    if (!held.operations.includes(operation)) throw new Error('The source does not allow this transfer operation')
    this.#held = undefined
    this.#end()
    return held.transfer
  }
  #end(): void {
    clearTimeout(this.#timer); this.#timer = undefined
    this.#hover(undefined); this.#origin = {}; this.#active = false
    for (const target of this.#targets.values()) target.dragging?.(false)
    // The iframe's MessagePort handoff can arrive just after native dragend.
    if (this.#held) this.#held.expires = Math.min(this.#held.expires, Date.now() + 1000)
  }
  /** An authenticated frame bridge transports offers and drops to this same
   * registry. The child owns hit testing and policy, never a second receiver. */
  connect(port: MessagePort): () => void {
    port.onmessage = ({data}) => {
      if (data?.kind === 'leave') {this.#hover(undefined); return}
      if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.y) || !validOffer(data.offer)) return
      const found = this.#target(this.#document.elementFromPoint(data.x, data.y)), target = found?.target
      const operation = this.#operation(target, data.offer, data)
      if (data.kind === 'offer' && Number.isSafeInteger(data.id)) {
        this.#hover(operation ? target : undefined, operation)
        const bounds = operation && found?.element.getBoundingClientRect()
        port.postMessage({id: data.id, operation, ...(bounds ? {bounds: {left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom}} : {})})
      } else if (data.kind === 'drop') {
        this.#hover(undefined)
        try {if (operation && operation === data.operation) target?.drop(data.data, operation, {})}
        catch (error) {target?.error?.(error)}
      }
    }
    return () => {this.#hover(undefined); port.close()}
  }
  #target(node: EventTarget | null): {element: Element; target: DropTarget} | undefined {
    let element = node && 'nodeType' in node ? node as Node : undefined
    while (element) {
      const target = this.#targets.get(element as Element)
      if (target) return {element: element as Element, target}
      element = element.parentNode ?? undefined
    }
    return undefined
  }
  #hover(target: DropTarget | undefined, operation?: DropOperation): void {
    if (this.#hovered !== target) this.#hovered?.hover?.(undefined)
    this.#hovered = target
    target?.hover?.(operation)
  }
  #operation(target: DropTarget | undefined, offer: DropOffer, point: Point): DropOperation | undefined {
    const proposed = target?.accepts(offer, point)
    return proposed && offer.operations.includes(proposed) ? proposed : undefined
  }
  #offer(transfer: DataTransfer, copy: boolean): DropOffer {
    const types = Array.from(transfer.types)
    const held = types.includes(transferType) && this.#held && this.#held.expires >= Date.now() ? this.#held : undefined
    const operations: DropOperation[] = ['copy', 'move', 'link'].filter(operation => transfer.effectAllowed === 'all'
      || transfer.effectAllowed === 'uninitialized' || transfer.effectAllowed.toLowerCase().includes(operation)) as DropOperation[]
    return {kinds: held ? kinds(held.transfer) : types.includes(transferType) ? ['workspace'] : types.includes('Files') ? ['files']
      : types.includes('text/html') ? ['image', 'text'] : types.some(type => type === 'text/plain' || type === 'text/uri-list') ? ['text'] : [],
      operations: held?.operations ?? operations, ...(held ? {entries: held.transfer.entries} : {}), copy}
  }
  #read(transfer: DataTransfer): DropData {
    if (Array.from(transfer.types).includes(transferType)) return {token: transfer.getData(transferType)}
    // Access is synchronous: a native drag's protected data store closes after drop.
    if (Array.from(transfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) throw new Error('Choose individual files to import a folder')
    const files = Array.from(transfer.files, file => ({file, filename: file.name}))
    if (files.length) return {...emptyTransfer(), files}
    const html = transfer.getData('text/html')
    if (html) {
      const parsed = new DOMParser().parseFromString(html, 'text/html'), images = parsed.querySelectorAll('img')
      const image = images.length === 1 && !parsed.body.textContent?.trim() ? images[0] : undefined
      if (image?.src) return {...emptyTransfer(), images: [{address: image.src, .../\.[a-z0-9]{2,5}$/i.test(image.alt) ? {name: image.alt} : {}}]}
    }
    const text = transfer.getData('text/plain') || transfer.getData('text/uri-list').split('\n').filter(line => !line.startsWith('#')).join('\n')
    return {...emptyTransfer(), quotes: text.trim() ? [{text}] : []}
  }
  // Desktop page drags use the same hit testing, policy and terminal delivery.
  relay(phase: 'move' | 'end' | 'cancel', x: number, y: number, transfer: Transfer): void {
    if (phase === 'cancel') {this.#hover(undefined); return}
    const target = this.#target(this.#document.elementFromPoint(x, y))?.target, offer: DropOffer = {kinds: kinds(transfer), operations: ['copy'], copy: true}
    const operation = this.#operation(target, offer, {x, y})
    this.#hover(operation ? target : undefined, operation)
    if (phase === 'end') {
      this.#hover(undefined)
      try {if (operation) target?.drop(transfer, operation, {})} catch (error) {target?.error?.(error)}
    }
  }
  #listen(): void {
    if (this.#remove) return
    const document = this.#document
    const start = (event: DragEvent) => {
      this.#end()
      this.#held = undefined
      const selection = document.getSelection(), element = event.target instanceof Element ? event.target : undefined
      this.#origin = {...element ? {element} : {}, ...selection?.rangeCount && !selection.isCollapsed ? {range: selection.getRangeAt(0).cloneRange()} : {}}
    }
    const end = () => this.#end()
    const handle = (event: DragEvent) => {
      const data = event.dataTransfer
      if (!data || this.#origin.element?.closest(fields)) return
      const offer = this.#offer(data, event.ctrlKey || event.altKey)
      if (!offer.kinds.length) return
      const target = this.#target(event.target)?.target, operation = this.#operation(target, offer, {x: event.clientX, y: event.clientY})
      // A file-only target does not replace the browser's text editing. Files
      // still cannot navigate the window when their destination refuses them.
      if (!operation && !offer.kinds.some(kind => kind === 'files' || kind === 'workspace')
        && (event.target as Element | null)?.closest?.(fields)) {this.#hover(undefined); return}
      // Managed data never navigates the window, including an invalid destination.
      event.preventDefault()
      data.dropEffect = operation ?? 'none'
      this.#hover(operation ? target : undefined, operation)
      if (event.type === 'drop') {
        const origin = this.#origin
        this.#hover(undefined)
        try {if (operation) target?.drop(this.#read(data), operation, origin)} catch (error) {target?.error?.(error)}
        end()
      }
    }
    const leave = (event: DragEvent) => {if (!event.relatedTarget) this.#hover(undefined)}
    const key = (event: KeyboardEvent) => {if (event.key === 'Escape') {this.#held = undefined; end()}}
    const copy = () => {const selected = document.getSelection(); this.#copied = selected?.rangeCount && !selected.isCollapsed
      ? {text: selected.toString(), range: selected.getRangeAt(0).cloneRange()} : undefined}
    const paste = (event: ClipboardEvent) => this.#target(event.target)?.target.paste?.(event, this.#copied)
    document.addEventListener('dragstart', start, true)
    document.addEventListener('dragend', end, true)
    document.addEventListener('dragover', handle)
    document.addEventListener('dragenter', handle)
    document.addEventListener('drop', handle)
    document.addEventListener('dragleave', leave)
    document.addEventListener('keydown', key, true)
    document.addEventListener('copy', copy, true)
    document.addEventListener('paste', paste)
    this.#remove = () => {
      document.removeEventListener('dragstart', start, true); document.removeEventListener('dragend', end, true)
      document.removeEventListener('dragover', handle); document.removeEventListener('dragenter', handle); document.removeEventListener('drop', handle)
      document.removeEventListener('dragleave', leave); document.removeEventListener('keydown', key, true)
      document.removeEventListener('copy', copy, true); document.removeEventListener('paste', paste)
      this.#copied = undefined; this.#origin = {}; this.#hover(undefined)
    }
  }
}

const kinds = (transfer: Transfer): DropOffer['kinds'] => [
  ...transfer.files.length ? ['files' as const] : [], ...transfer.entries.length ? ['workspace' as const] : [],
  ...transfer.images.length ? ['image' as const] : [], ...transfer.quotes.length ? ['text' as const] : [],
]
const documents = new WeakMap<Document, DragDrop>()
export function dragDrop(document: Document): DragDrop {
  let owner = documents.get(document)
  if (!owner) {owner = new DragDrop(document); documents.set(document, owner)}
  return owner
}
export function dropTarget(element: Element, target: DropTarget): () => void {return dragDrop(element.ownerDocument).register(element, target)}

const validOffer = (value: DropOffer | undefined): value is DropOffer => !!value && Array.isArray(value.kinds)
  && value.kinds.length <= 4 && value.kinds.every(kind => ['files', 'workspace', 'image', 'text'].includes(kind))
  && Array.isArray(value.operations) && value.operations.length <= 3 && value.operations.every(operation => ['copy', 'move', 'link'].includes(operation))
  && typeof value.copy === 'boolean'

/** Chromium blocks native cross-site iframe drags. While an internal gesture
 * runs, its enclosing element receives native input and this port asks the
 * child's existing target registry. File authority stays in the host token. */
export function frameDropTarget(element: HTMLElement, frame: HTMLIFrameElement, port: MessagePort): () => void {
  let sequence = 0, pending = false, requested = '', answered = '', operation: DropOperation | undefined
  let accepted: {left: number; top: number; right: number; bottom: number} | undefined
  let current: {offer: DropOffer; x: number; y: number} | undefined, pointerEvents: string | undefined
  port.onmessage = ({data}) => {
    if (data?.id !== sequence) return
    pending = false; answered = requested
    operation = ['copy', 'move', 'link'].includes(data.operation) ? data.operation : undefined
    accepted = data.bounds && [data.bounds.left, data.bounds.top, data.bounds.right, data.bounds.bottom].every(Number.isFinite) ? data.bounds : undefined
  }
  const clear = () => {sequence++; pending = false; requested = ''; answered = ''; operation = undefined; accepted = undefined; current = undefined; port.postMessage({kind: 'leave'})}
  const release = dropTarget(element, {
    dragging: active => {
      if (active) {pointerEvents ??= frame.style.pointerEvents; frame.style.pointerEvents = 'none'}
      else {
        if (pointerEvents !== undefined) {frame.style.pointerEvents = pointerEvents; pointerEvents = undefined}
        clear()
      }
    },
    accepts: (offered, point) => {
      const bounds = frame.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const offer = {kinds: offered.kinds, operations: offered.operations, copy: offered.copy}
      current = {offer, x: (point.x - bounds.left) * frame.clientWidth / bounds.width, y: (point.y - bounds.top) * frame.clientHeight / bounds.height}
      // Acceptance covers the target, not one sampled pixel. The pointer may
      // keep moving while the child answers; drop still rechecks its policy.
      const key = JSON.stringify(offer)
      if (!pending || requested !== key) {
        requested = key; pending = true
        port.postMessage({kind: 'offer', id: ++sequence, ...current})
      }
      return answered === key && accepted && current.x >= accepted.left && current.x < accepted.right
        && current.y >= accepted.top && current.y < accepted.bottom ? operation : undefined
    },
    hover: operation => {if (!operation) port.postMessage({kind: 'leave'})},
    drop: (data, operation) => {if (current) port.postMessage({kind: 'drop', ...current, operation, data})},
  })
  return () => {release(); port.close()}
}
