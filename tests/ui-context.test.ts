import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {uiClient} from '../host/ui-client.ts'
import {uiContext} from '../shared/document-context.ts'
import {readUIContext} from '../shared/html.ts'
import {resolveStyle} from '../shared/ui/styles.ts'

test('appearance acknowledgement waits for rendered content, not viewport visibility, and never publishes a superseded revision', async () => {
  const messages: {revision: string}[] = [], pending: (() => void)[] = []
  let receive!: (event: unknown) => void
  const root = {style: {colorScheme: ''}, classList: {toggle() {}}, dataset: {} as Record<string, string>}
  const parent = {postMessage: (message: {revision: string}) => messages.push(message)}
  runInNewContext(`(${readUIContext.toString()})('', present)`, {
    parent, document: {documentElement: root},
    addEventListener: (_type: string, listener: typeof receive) => {receive = listener},
    requestAnimationFrame: () => 0, // The browser suspends paint for this offscreen document.
    present: () => new Promise<void>(resolve => pending.push(resolve)),
  })
  const send = (revision: string, scheme: string) => receive({source: parent,
    data: {protocol: 'berry.ui.context/1', revision, appearance: {scheme, inline: false}}})
  send('first', 'light')
  send('second', 'dark')
  pending[0]!()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(messages.length, 0)
  pending[1]!()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(messages.map(message => message.revision), ['second'])
  assert.equal(root.dataset.appearance, 'second')
})

// The context script runs in every UI document; here it runs against the few
// document facilities it touches, so its effects can be read back.
function documentWith() {
  const properties = new Map<string, string>()
  const receive: ((event: unknown) => void)[] = []
  const root = {style: {setProperty: (name: string, value: string) => properties.set(name, value), removeProperty: (name: string) => properties.delete(name), colorScheme: ''}, classList: {toggle() {}}, dataset: {} as Record<string, string>}
  const frames: (() => void)[] = [], sizes: {height: number}[] = []
  let resize = () => {}, mutation = () => {}
  const body = {height: 80, getBoundingClientRect: () => ({height: body.height})}
  const parent = {postMessage(value: {height: number}) {sizes.push(value)}}
  runInNewContext(uiContext, {
    parent, requestAnimationFrame(callback: () => void) {frames.push(callback)}, getComputedStyle: () => ({marginTop: '0', marginBottom: '0'}),
    ResizeObserver: class {constructor(callback: () => void) {resize = callback} observe() {}},
    MutationObserver: class {constructor(callback: () => void) {mutation = callback} observe() {}},
    addEventListener: (_type: string, listener: (event: unknown) => void) => {receive.push(listener)},
    document: {readyState: 'complete', documentElement: root, body,
      createElement: () => ({textContent: ''}), head: {prepend() {}}},
  })
  return {properties, root, body, sizes, resize: () => resize(), mutation: () => mutation(), paint: () => frames.splice(0).forEach(callback => callback()),
    send: (appearance: unknown) => receive.forEach(listener => listener({source: parent, data: {protocol: 'berry.ui.context/1', appearance}}))}
}

test('a document reports its current layout while content is loading and continues incremental resizing', () => {
  const page = documentWith()
  page.send({scheme: 'light', inline: true})
  page.paint()
  page.body.height = 160
  page.resize(); page.paint()
  assert.deepEqual(page.sizes.map(value => value.height), [80, 160])
  page.body.height = 200
  page.resize(); page.paint()
  assert.deepEqual(page.sizes.map(value => value.height), [80, 160, 200])
})

test('a document waits for its host appearance before reporting layout', () => {
  const page = documentWith()
  page.paint()
  assert.equal(page.sizes.length, 0)
  page.send({scheme: 'light', inline: true})
  page.mutation(); page.paint()
  assert.deepEqual(page.sizes.map(value => value.height), [80])
})

test('documents admit only bounded passive CSS values in the host namespace', () => {
  const page = documentWith()
  page.send({scheme: 'light', inline: false, variables: {
    '--berry-font-sans': 'Inter, system-ui', '--berry-terminal-red': '#cd3131', '--berry-border-width': '1px',
    '--outside': 'red', '--berry-x': 'red;}body{display:none', '--berry-url': 'url(https://example.test)',
    '--berry-expression': 'expression(alert(1))', '--berry-escape': 'x\\79', '--berry-import': '@import evil',
    '--berry-number': 1, '--berry-long': 'x'.repeat(501), '--berry-comment': 'red/*hidden*/',
  }})
  assert.deepEqual(Object.fromEntries(page.properties), {'--berry-font-sans': 'Inter, system-ui', '--berry-terminal-red': '#cd3131', '--berry-border-width': '1px'})
  page.send({scheme: 'light', inline: false, variables: Object.fromEntries(Array.from({length: 257}, (_, i) => ['--berry-key-' + i, '1px']))})
  assert.equal(page.properties.size, 3, 'An oversized payload cannot replace the current design')
})

test('documents validate component geometry and avatar palettes without admitting CSS through component data', () => {
  const page = documentWith(), style = resolveStyle('berry', 'light', 'web'), base = {scheme: 'light', inline: true}
  const components = {control: style.components.control, referenceChip: style.components.referenceChip, agentTile: style.components.agentTile, progress: style.components.progress}
  page.send({...base, components, avatar: style.color.avatar})
  for (const invalid of [{...components, control: {...components.control, toolbar: -1}}, {...components, agentTile: {corner: 4, lettering: 0.4}},
    {...components, referenceChip: {...components.referenceChip, title: {fontSize: '14px;}', lineHeight: 20}}}])
    page.send({...base, components: invalid, avatar: ['red;}body{display:none']})
  assert.deepEqual(JSON.parse(page.root.dataset.components!), components)
  assert.deepEqual(JSON.parse(page.root.dataset.avatar!), style.color.avatar)
})

test('the document SDK skips superseded draft observations and pins in-flight commands',async()=>{
  const receive:((event:unknown)=>void)[]=[],commands:any[]=[],second=Promise.withResolvers<void>()
  const surface='surface:'+'a'.repeat(64),snapshot=(revision:number)=>({source:{surface,revision},initial:{title:'Revision '+revision}})
  const window:any={},seen:number[]=[],errors:unknown[]=[]
  const parent={postMessage(message:any,_origin:string,ports?:MessagePort[]){
    if(message.protocol!=='berry.ui/1')return
    const command=message.command,port=ports![0]!
    void(async()=>{
      if(command.operation==='document')return snapshot(1)
      commands.push(command)
      if(command.command.operation==='read_draft'){
        if(command.source.revision===2)await second.promise
        return {version:1,value:command.source.revision}
      }
      return {accepted:true}
    })().then(result=>{port.postMessage({result});port.close()})
  }}
  runInNewContext(uiClient(),{
    window,parent,MessageChannel,setTimeout,clearTimeout,console,requestAnimationFrame(){},
    ResizeObserver:class{observe(){}}, MutationObserver:class{observe(){}},
    addEventListener:(_type:string,listener:(event:unknown)=>void)=>receive.push(listener),
    document:{readyState:'complete',documentElement:{style:{setProperty(){},removeProperty(){}},classList:{toggle(){}},dataset:{}},
      body:{getBoundingClientRect:()=>({height:0})},createElement:()=>({textContent:''}),head:{prepend(){}}},
  })
  const deliver=(revision:number,source:unknown=parent)=>receive.forEach(listener=>listener({source,data:{protocol:'berry.ui.context/1',document:snapshot(revision)}}))
  const release=await window.berryUI.observeDraft('form',(draft:any)=>seen.push(draft.value),(error:unknown)=>errors.push(error))
  assert.deepEqual(seen,[1])
  const submitting=window.berryUI.submit('save','original','request')
  deliver(2)
  await submitting
  assert.equal(commands.find(command=>command.command.operation==='submit').source.revision,1)
  await new Promise(resolve=>setTimeout(resolve,5))
  deliver(3);deliver(4,{})
  second.resolve()
  const until=Date.now()+5000
  while(seen.at(-1)!==3 && Date.now()<until)await new Promise(resolve=>setTimeout(resolve,5))
  assert.deepEqual(seen,[1,3])
  deliver(2);release();deliver(5)
  await new Promise(resolve=>setTimeout(resolve,5))
  assert.deepEqual(seen,[1,3]);assert.deepEqual(errors,[])
})
