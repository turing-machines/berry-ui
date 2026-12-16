import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reconcileData} from '../host/ui-data.ts'

test('publisher changes preserve local edits on unchanged paths and remove retired fields',()=>{
  const before={subject:'One',form:{text:'original',cc:'',retired:true},files:['first']}
  const live={subject:'One',form:{text:'typed by the person',cc:'person@example.test',retired:false,local:1},files:['local']}
  const after={subject:'Two',form:{text:'original',cc:''},files:['first']}
  assert.deepEqual(reconcileData(before,live,after),{subject:'Two',form:{text:'typed by the person',cc:'person@example.test',local:1},files:['local']})
  assert.deepEqual(reconcileData(before,live,{...after,form:{text:'Agent replacement',cc:''},files:['new']}),
    {subject:'Two',form:{text:'Agent replacement',cc:'person@example.test',local:1},files:['new']})
  assert.deepEqual(live.form,{text:'typed by the person',cc:'person@example.test',retired:false,local:1})
})

test('initial values, scalar replacements and arbitrary JSON keys remain data',()=>{
  assert.equal(reconcileData(undefined,undefined,'first'),'first')
  assert.equal(reconcileData({old:1},{old:2},null),null)
  const result=reconcileData({}, {}, JSON.parse('{"__proto__":{"polluted":true}}'))
  assert.equal(Object.hasOwn(result as object,'__proto__'),true)
  assert.equal(Object.getPrototypeOf(result!).polluted,undefined)
})
