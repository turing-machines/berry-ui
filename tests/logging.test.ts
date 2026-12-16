import {test} from 'node:test'
import assert from 'node:assert/strict'
import {type LogRecord} from '../../utils/log.ts'
import {ClientLogging} from '../shared/logging.ts'

test('browser layout notifications remain classified without swallowing exceptions or logging event text', async () => {
  const lines:string[]=[]
  const diagnostics=new ClientLogging({runId:'browser-errors',write:async line=>{lines.push(line)}})
  diagnostics.browserFailure({message:'ResizeObserver loop completed with undelivered notifications.'})
  diagnostics.browserFailure({message:'private authored text',error:new TypeError('private secret')})
  diagnostics.browserFailure({message:'unknown private event'})
  diagnostics.browserFailure({message:'private exception',error:new TypeError('private value'),
    filename:'https://private.example/_expo/static/js/web/index-0123456789abcdef0123456789abcdef.js',lineno:41,colno:763})
  diagnostics.browserFailure({message:'private script',error:new Error('private value'),
    filename:'https://private.example/private.js?token=private',lineno:41,colno:763})
  await diagnostics.close()
  const records=lines.map(line=>JSON.parse(line)),layout=records.find(record=>record.name==='client.layout')
  assert.equal(layout.severityText,'warn')
  assert.equal(layout.attributes.reason,'resize-observer-loop')
  const failures=records.filter(record=>record.name==='client.failure')
  assert.deepEqual(failures.map(record=>record.attributes.errorType),['TypeError','UnknownError','TypeError','Error'])
  assert.equal(failures[2].attributes.sourceId,'renderer:0123456789abcdef0123456789abcdef')
  assert.equal(failures[2].attributes.sourceLine,41)
  assert.equal(failures[2].attributes.sourceColumn,763)
  assert.equal(failures[3].attributes.sourceId,undefined)
  assert.equal(failures[3].attributes.sourceLine,undefined)
  assert.ok(failures.every(record=>record.severityText==='error'))
  assert.ok(!lines.join('').includes('private'))
})

test('a saturated client output cannot block work and reports loss after the writer recovers', async () => {
  const gate = Promise.withResolvers<void>(), lines: string[] = []
  const diagnostics = new ClientLogging({runId: 'client-log-test', write: async line => {await gate.promise; lines.push(line)}})
  try {
    for (let index = 0; index < 2000; index++) diagnostics.log.emit('info', 'client.test', {count: index, durationMs: 1})
    gate.resolve()
    await new Promise(resolve => setTimeout(resolve, 5))
    diagnostics.failure(new Error('private-client-error'), 'render')
    diagnostics.sample()
    diagnostics.sample()
    assert.equal(await diagnostics.close(), true)
    const records = lines.map(line => JSON.parse(line) as LogRecord)
    assert.ok(records.some(record => record.name === 'logging.output' && Number(record.attributes.dropped) > 0))
    assert.equal(records.filter(record => record.name === 'logging.output').length, 1)
    assert.equal(records.filter(record => record.name === 'operation.summary').length, 1, 'Unchanged timing summaries are silent across sampling and close')
    assert.equal(records.find(record => record.name === 'operation.summary')!.attributes.count, 2000, 'Loss of detailed output does not reset cumulative measurements')
    assert.ok(records.some(record => record.name === 'client.failure' && record.attributes.operation === 'render'))
    assert.equal(lines.join('').includes('private-'), false)
    assert.ok(lines.length < 2000)
  } finally {gate.resolve(); await diagnostics.close()}
})
