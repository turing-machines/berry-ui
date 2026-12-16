import {test} from 'node:test'
import assert from 'node:assert/strict'
import {A2UI, parseA2UI, validateAction} from '../../adapters/a2ui/protocol.ts'
import {catalogId} from '../../adapters/a2ui/forms.ts'
import {pointer, lookup, update} from '../../adapters/a2ui/data.ts'
import {a2uiSnapshotHTML} from '../shared/a2ui/html.ts'
import {documentBytes,messages,hostileText} from './fixtures/a2ui-messages.ts'
import type {Value} from '../../runtime/memory/value.ts'

const create=()=>{const protocol=new A2UI();protocol.apply(messages[0]!);return protocol}
const components=(items:Value[])=>({version:'v0.9.1',updateComponents:{surfaceId:'notes',components:items}})

test('A2UI reports malformed protocol envelopes separately from an unsupported catalog',()=>{
  for(const message of [null,[],{version:'0.9.1',catalogId},{version:'0.9.1',componentUpdate:{}}])
    assert.throws(()=>new A2UI().apply(message),/Each A2UI protocol message requires version:"v0.9.1"/)
  for(const message of [{version:'v0.9.1'}, {version:'v0.9.1',componentUpdate:{}},components([])])
    assert.throws(()=>new A2UI().apply(message),/first A2UI message must create its surface.*createSurface.*updateComponents.*updateDataModel/)
  assert.throws(()=>new A2UI().apply({version:'v0.9.1',createSurface:{surfaceId:'form',catalogId:'uninstalled'}}),/Unsupported A2UI catalog/)
  assert.equal(parseA2UI(documentBytes()).catalogId,catalogId)
})

test('A2UI authoring feedback names the refused field and the official operation keys',()=>{
  assert.throws(()=>create().apply({...components([{id:'root',component:'Text',text:'Note'}]),
    updateComponents:{surfaceId:'notes',root:'root',components:[{id:'root',component:'Text',text:'Note'}]}}),
    /\/updateComponents.*additionalProperty":"root".*Allowed updateComponents payload keys: surfaceId, components/)
  for(const field of ['model','operations'])assert.throws(()=>create().apply({version:'v0.9.1',
    updateDataModel:{surfaceId:'notes',[field]:{note:''}}}),error=>{
      assert.ok(error instanceof Error)
      assert.match(error.message,new RegExp('additionalProperty":"'+field+'"'))
      assert.match(error.message,/Allowed updateDataModel payload keys: surfaceId, path, value/)
      return true
    })
  const valid=create();valid.apply(components([{id:'root',component:'Text',text:{path:'/note'}}]))
  valid.apply({version:'v0.9.1',updateDataModel:{surfaceId:'notes',value:{note:'Accepted'}}})
  assert.deepEqual(valid.snapshot().data,{note:'Accepted'})
})

test('A2UI validates official envelopes and the declared finite catalog before publication',()=>{
  const result=parseA2UI(documentBytes())
  assert.equal(result.surfaceId,'notes');assert.equal(result.components.length,8)
  assert.deepEqual(result.data,{note:'',confirmed:false})
  for(const value of [
    {version:'v1',createSurface:{surfaceId:'notes',catalogId}},
    {version:'v0.9.1',createSurface:{surfaceId:'notes',catalogId:'upstream-basic'}},
    {version:'v0.9.1',createSurface:{surfaceId:'notes',catalogId,theme:{primaryColor:'red'}}},
    components([{id:'root',component:'WebView',url:'https://example.com'}]),
    components([{id:'root',component:'Text',text:{call:'fetch',args:{}}}]),
    components([{id:'root',component:'TextField',label:'Secret',value:{path:'/secret'},variant:'obscured'}]),
    components([{id:'root',component:'Column',children:{componentId:'row',path:'/items'}}]),
    components([{id:'root',component:'Text',text:'x',onclick:'evil()'}]),
  ])assert.throws(()=>create().apply(value))
  assert.throws(()=>parseA2UI(Buffer.from([255])),/encoded|encoding/i)
  assert.throws(()=>parseA2UI(Buffer.alloc(262145)),/256 KiB/)
})

test('A2UI state accepts forward references but final documents must be bounded, complete trees',()=>{
  const p=create()
  p.apply(components([{id:'root',component:'Column',children:['later']}]))
  assert.throws(()=>p.snapshot(),/unresolved/)
  p.apply(components([{id:'later',component:'Text',text:'first'}]))
  assert.equal(p.snapshot().components.length,2)
  p.apply(components([{id:'later',component:'Text',text:'replaced'}]))
  assert.equal(p.snapshot().components.length,2)
  assert.equal(p.snapshot().components[1]!.text,'replaced')
  p.apply(components([{id:'later',component:'Card',child:'root'}]))
  assert.throws(()=>p.snapshot(),/cycle/)
  assert.throws(()=>p.apply(components([{id:'x',component:'Divider'},{id:'x',component:'Divider'}])),/Duplicate/)
  assert.throws(()=>p.apply({version:'v0.9.1',deleteSurface:{surfaceId:'other'}}),/created surface/)
  p.apply({version:'v0.9.1',deleteSurface:{surfaceId:'notes'}})
  assert.throws(()=>p.snapshot(),/no live/)
  p.apply(messages[0]!);p.apply(messages[1]!);p.apply(messages[2]!)
  assert.equal(p.snapshot().surfaceId,'notes')
  const deep=create();deep.apply(components(Array.from({length:34},(_,i)=>i===33 ? {id:String(i),component:'Divider'} : {id:i===0?'root':String(i),component:'Card',child:String(i+1)})))
  assert.throws(()=>deep.snapshot(),/bounds/)
  const typed=create();typed.apply(messages[1]!);typed.apply({version:'v0.9.1',updateDataModel:{surfaceId:'notes',value:{note:4}}})
  assert.throws(()=>typed.snapshot(),/binding/)
})

test('data pointers preserve literal keys and JSON invariants without touching prototypes',()=>{
  assert.deepEqual(pointer('/a~1b/~0'),['a/b','~'])
  const value=update({},'/__proto__/polluted','safe')
  assert.equal(lookup(value,'/__proto__/polluted'),'safe');assert.equal(Object.getPrototypeOf(value),Object.prototype)
  assert.equal(lookup({},'/toString'),undefined)
  assert.deepEqual(update({a:1},'/a'),{})
  assert.deepEqual(update({a:[1]},'/a/1',2),{a:[1,2]})
  for(const path of ['relative','/bad~2'])assert.throws(()=>pointer(path))
  assert.throws(()=>update({a:[1]},'/a/3',2),/sparse/)
  assert.throws(()=>update({a:[1]},'/a/0'),/array deletion/)
  assert.throws(()=>update({},'/'),/Root data deletion/)
  assert.throws(()=>update({a:1},'/a/b',2),/scalar/)
})

test('generated HTML separates authored data from executable renderer code',()=>{
  const html=a2uiSnapshotHTML(parseA2UI(documentBytes()), 'selected', [])
  assert.ok(!html.includes(hostileText))
  assert.ok(html.includes('\\u003c/script>'))
  assert.ok(!html.includes('innerHTML'))
  assert.match(html,/Content-Security-Policy/)
  assert.doesNotMatch(html, /<script[^>]+src=/)
})

test('an A2UI event must identify an action button in the original accepted document',()=>{
  const snapshot = parseA2UI(documentBytes())
  const action = {name:'save',surfaceId:'notes',sourceComponentId:'save',timestamp:'2026-09-29T12:00:00Z',context:{note:'retained'}}
  const input = {message:{version:'v0.9.1',action},metadata:{}}
  validateAction(snapshot,'save',input)
  for (const change of [{surfaceId:'other'}, {sourceComponentId:'note'}, {name:'other'}, {timestamp:'invalid'}])
    assert.throws(()=>validateAction(snapshot,'save',{...input,message:{...input.message,action:{...action,...change}}}))
})

test('ChoicePicker validates single and multiple selections against its catalog options',()=>{
  const choice={id:'root',component:'ChoicePicker',variant:'mutuallyExclusive',options:[{label:'Short',value:'short'},{label:'Detailed',value:'detailed'}],value:{path:'/answer'}}
  const check=(value:Value,variant='mutuallyExclusive')=>{
    const p=create();p.apply(components([{...choice,variant}]))
    p.apply({version:'v0.9.1',updateDataModel:{surfaceId:'notes',value:{answer:value}}})
    return p.snapshot()
  }
  assert.deepEqual(check(['short']).data,{answer:['short']})
  assert.deepEqual(check(['short','detailed'],'multipleSelection').data,{answer:['short','detailed']})
  for(const value of [['foreign'],['short','detailed'],['short','short'],'short'])assert.throws(()=>check(value),/choice binding/)
})
