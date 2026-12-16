import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DragDrop, dragDrop, frameDropTarget} from '../shared/drag-drop.ts'
import {emptyTransfer, type DropData} from '../shared/transfer.ts'

// The unit boundary is event routing and transfer lifetime. Packaged journeys
// exercise native browser propagation, protected DataTransfer and iframe delivery.
class ElementFixture extends EventTarget {
  nodeType = 1
  parentNode: ElementFixture | null = null
  draggable = false
  editable = false
  closest() {return this.editable ? this : null}
  getBoundingClientRect() {return {left: 0, top: 0, right: 100, bottom: 100}}
}
class DocumentFixture extends EventTarget {
  point: ElementFixture | null = null
  getSelection() {return null}
  elementFromPoint() {return this.point}
}
function event(type: string, target: ElementFixture, dataTransfer: unknown) {
  const event = new Event(type, {cancelable: true})
  Object.defineProperties(event, {target: {value: target}, dataTransfer: {value: dataTransfer}, ctrlKey: {value: false}, altKey: {value: false}})
  return event
}
const data = () => ({types: ['Files'], effectAllowed: 'copy', dropEffect: 'none', items: [], files: [new File(['content'], 'note.txt')], getData: () => ''})

test('nested targets receive one drop and a disabled child blocks its enclosing composer', () => {
  const document = new DocumentFixture(), owner = new DragDrop(document as unknown as Document)
  const parent = new ElementFixture(), child = new ElementFixture()
  child.parentNode = parent
  const received: string[] = [], hovered: unknown[] = []
  const outer = owner.register(parent as unknown as Element, {accepts: () => 'copy', drop: () => received.push('parent')})
  let enabled = true
  const inner = owner.register(child as unknown as Element, {accepts: () => enabled ? 'copy' : undefined,
    drop: () => received.push('child'), hover: value => hovered.push(value)})
  const transfer = data()
  Object.defineProperty(transfer, 'files', {get: () => {throw Error('Hover accessed file bytes')}})
  document.dispatchEvent(event('dragover', child, transfer))
  assert.equal(transfer.dropEffect, 'copy')
  document.dispatchEvent(event('drop', child, data()))
  assert.deepEqual(received, ['child'])
  enabled = false
  const refused = data()
  document.dispatchEvent(event('drop', child, refused))
  assert.equal(refused.dropEffect, 'none')
  assert.deepEqual(received, ['child'])
  inner()
  assert.equal(hovered.at(-1), undefined)
  document.dispatchEvent(event('drop', child, data()))
  assert.deepEqual(received, ['child', 'parent'])
  outer()
  document.dispatchEvent(event('drop', child, data()))
  assert.deepEqual(received, ['child', 'parent'])
})

test('an internal transfer grants exactly one read and forged tokens grant none', () => {
  const document = new DocumentFixture(), owner = new DragDrop(document as unknown as Document), element = new ElementFixture()
  const source = {...emptyTransfer(), entries: [{runtimeId: 'runtime', generation: 2, resource: 'workspace-a', path: 'source.txt', directory: false}]}
  const release = owner.source(element as unknown as HTMLElement, source, ['copy', 'move'])
  let token = ''
  const transfer = {effectAllowed: '', setData: (_type: string, value: string) => {token = value}}
  element.dispatchEvent(event('dragstart', element, transfer))
  assert.equal(transfer.effectAllowed, 'copyMove')
  assert.throws(() => owner.claim('forged', 'copy'), /ended/)
  assert.throws(() => owner.claim(token, 'link'), /does not allow/)
  assert.equal(owner.claim(token, 'copy'), source)
  assert.throws(() => owner.claim(token, 'copy'), /ended/)
  release()
  assert.equal(element.draggable, false)
})

test('drop captures native files once and respects the allowed source operation', () => {
  const document = new DocumentFixture(), owner = new DragDrop(document as unknown as Document), element = new ElementFixture()
  const received: DropData[] = []
  let requested: 'copy' | 'move' = 'move'
  const release = owner.register(element as unknown as Element, {accepts: () => requested, drop: value => received.push(value)})
  document.dispatchEvent(event('drop', element, data()))
  assert.equal(received.length, 0)
  requested = 'copy'
  const transfer = data()
  document.dispatchEvent(event('drop', element, transfer))
  transfer.files.length = 0
  assert.equal(received.length, 1)
  assert.equal('files' in received[0]! && received[0].files[0]?.filename, 'note.txt')
  release()
})

test('Escape revokes an internal drag and cleans target feedback', () => {
  const document = new DocumentFixture(), owner = new DragDrop(document as unknown as Document), element = new ElementFixture()
  const hovered: unknown[] = []
  const release = owner.register(element as unknown as Element, {accepts: () => 'copy', drop: () => {}, hover: value => hovered.push(value)})
  const source = owner.source(element as unknown as HTMLElement, emptyTransfer(), ['copy'])
  let token = ''
  element.dispatchEvent(event('dragstart', element, {setData: (_type: string, value: string) => {token = value}}))
  document.dispatchEvent(event('dragover', element, data()))
  const escape = new Event('keydown')
  Object.defineProperty(escape, 'key', {value: 'Escape'})
  document.dispatchEvent(escape)
  assert.equal(hovered.at(-1), undefined)
  assert.throws(() => owner.claim(token, 'copy'), /ended/)
  source(); release()
})

test('a file-only composer preserves native text editing while refusing file navigation', () => {
  const document = new DocumentFixture(), owner = new DragDrop(document as unknown as Document), element = new ElementFixture()
  element.editable = true
  const release = owner.register(element as unknown as Element, {accepts: () => undefined, drop: () => assert.fail('Refused drop was delivered')})
  const text = event('drop', element, {...data(), types: ['text/plain', 'text/html']})
  document.dispatchEvent(text)
  assert.equal(text.defaultPrevented, false)
  const file = event('drop', element, data())
  document.dispatchEvent(file)
  assert.equal(file.defaultPrevented, true)
  release()
})

test('frame transfers negotiate with the child registry and keep one-use authority in the host', async () => {
  class Port {
    messages: unknown[] = []
    peer!: Port
    onmessage: ((event: {data: any}) => void) | null = null
    postMessage(data: unknown) {this.messages.push(data); queueMicrotask(() => this.peer.onmessage?.({data}))}
    close() {this.onmessage = null}
  }
  const parent = new DocumentFixture(), child = new DocumentFixture(), surface = new ElementFixture(), content = new ElementFixture()
  Object.assign(surface, {ownerDocument: parent})
  child.point = content
  const owner = dragDrop(parent as unknown as Document), receiver = new DragDrop(child as unknown as Document)
  const hostPort = new Port(), childPort = new Port()
  hostPort.peer = childPort; childPort.peer = hostPort
  const frame = {style: {pointerEvents: ''}, clientWidth: 100, clientHeight: 100,
    getBoundingClientRect: () => ({left: 0, top: 0, width: 100, height: 100})}
  const disconnect = receiver.connect(childPort as unknown as MessagePort)
  const removeFrame = frameDropTarget(surface as unknown as HTMLElement, frame as unknown as HTMLIFrameElement, hostPort as unknown as MessagePort)
  const received: unknown[] = []
  let enabled = true
  const removeTarget = receiver.register(content as unknown as Element, {accepts: () => enabled ? 'copy' : undefined,
    drop: (data, operation) => {assert.ok('token' in data); received.push(owner.claim(data.token, operation))}})
  const carried = {...emptyTransfer(), entries: [{runtimeId: 'runtime', generation: 1, resource: 'workspace', path: 'file.bin', directory: false}]}
  const source = new ElementFixture(), removeSource = owner.source(source as unknown as HTMLElement, carried, ['copy', 'move'])
  let token = ''
  const transfer = {...data(), types: ['application/x-berry-transfer'], effectAllowed: 'copyMove',
    setData: (_type: string, value: string) => {token = value}, getData: () => token}
  const at = (type: string, x = 10) => {
    const value = event(type, surface, transfer)
    Object.defineProperties(value, {clientX: {value: x}, clientY: {value: 10}})
    parent.dispatchEvent(value)
  }
  const settle = () => new Promise<void>(resolve => setImmediate(resolve))
  source.dispatchEvent(event('dragstart', source, transfer))
  assert.equal(frame.style.pointerEvents, 'none')
  at('dragover'); await settle(); at('dragover', 20)
  assert.equal(transfer.dropEffect, 'copy', JSON.stringify({host: hostPort.messages, child: childPort.messages}))
  at('drop', 30); await settle()
  assert.deepEqual(received, [carried])
  assert.equal(frame.style.pointerEvents, '')
  assert.throws(() => owner.claim(token, 'copy'), /ended/)
  source.dispatchEvent(event('dragstart', source, transfer))
  at('dragover'); await settle(); at('dragover')
  enabled = false
  at('drop'); await settle()
  assert.deepEqual(received, [carried], 'The child revalidates its current policy before delivery')
  removeSource(); removeTarget(); removeFrame(); disconnect()
})
