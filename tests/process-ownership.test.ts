import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {LocalComputerResource} from '../../adapters/computer/resource.ts'
import {terminalView} from '../host/terminal.ts'
import {Logger} from '../../utils/log.ts'
import {clock, environment, until} from "../../tests/fixtures/process-ownership.ts"

test('a PTY has one VT state for human and program input, terminal resizing and late views', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'berry-terminal-'))
  const computer = new LocalComputerResource('computer', environment, clock)
  // A PTY carries bytes; one data event can combine or split separate writes.
  // Frame the fixture's logical messages without assuming OS chunk boundaries.
  const program = `if (!process.stdin.isTTY) throw Error('A real PTY is required'); process.stdin.setRawMode(true); process.stdout.write('\\x1b[2J\\x1b[3;5HREADY'); let pending = ''; process.stdin.on('data', x => { pending += x.toString(); let end; while ((end = pending.indexOf('\\n')) >= 0) { process.stdout.write('[' + pending.slice(0, end) + ']'); pending = pending.slice(end + 1); } }); setTimeout(()=>process.exit(0),15000)`
  const process = await computer.start({command: globalThis.process.execPath, args: ['-e', program], cwd: directory, timeout: 16000, bytes: 1048576, terminal: {cols: 80, rows: 24}})
  let elapsed = 0
  const site = await terminalView(process, {now: () => clock.now() + elapsed, wait: (ms, signal) => clock.wait(ms, signal)}, Logger.silent())
  t.after(async () => {await site.close(); await process.stop(); await process.done; await rm(directory, {recursive: true, force: true})})
  await until(() => process.read(), page => page.screen!.lines[2] === '    READY')
  const send = (input: unknown) => fetch(site.url + 'api/resource', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(input)})
  assert.equal((await send({chars: 'human\n'})).status, 409, 'Observation grants no input')
  const held = await (await send({operation: 'claim', client: 'view-a'})).json()
  assert.equal((await send({operation: 'claim', client: 'view-b'})).status, 409, 'Two observers cannot both become writers')
  const input = {operation: 'write', token: held.token, sequence: 1, chars: 'human\n'}
  assert.equal((await send(input)).status, 200)
  assert.equal((await send(input)).status, 409, 'Losing a write acknowledgement cannot repeat its bytes')
  await process.write('agent\n', false, AbortSignal.timeout(1000))
  const observed = await until(() => process.read(), page => page.screen!.lines.join('\n').includes('[human][agent]'))
  const resize = (sequence: number, cols: number) => send({operation: 'resize', token: held.token, sequence, cols, rows: 30})
  assert.equal((await resize(2, 100)).status, 200)
  const late = await (await fetch(site.url + 'api/resource')).json() as any
  assert.equal(late.screen.cols, 100); assert.equal(late.screen.rows, 30)
  assert.match(late.screen.ansi, /READY\[human\]\[agent\]/)
  assert.ok(late.cursor > observed.cursor)
  assert.equal((await resize(3, 1000)).status, 200)
  const fitted = await process.read()
  assert.equal(fitted.screen!.cols, 240)
  assert.equal((await resize(4, 1001)).status, 200)
  assert.equal((await process.read()).cursor, fitted.cursor, 'The same fitted grid has no new screen to observe')
  assert.equal((await resize(5, 0)).status, 409)
  elapsed = 10001
  assert.equal((await send({operation: 'renew', token: held.token})).status, 409, 'An expired view cannot renew itself')
  const next = await (await send({operation: 'claim', client: 'view-b'})).json()
  assert.notEqual(next.token, held.token)
  assert.equal((await send({...input, sequence: 6})).status, 409, 'Late input from the previous writer is fenced')
  assert.equal((await send({operation: 'resize', token: next.token, sequence: 1, cols: 120, rows: 40})).status, 200)
  assert.equal((await send({operation: 'release', token: next.token})).status, 200)
  assert.equal((await send({operation: 'write', token: next.token, sequence: 2, chars: 'released\n'})).status, 409)
  await assert.rejects(process.write('', true, AbortSignal.timeout(1000)), /no pipe EOF/)
  assert.equal((await fetch(new URL('/api/resource', site.url))).status, 404)
  await site.close()
  assert.equal(process.finished, false, 'Detaching observers does not stop independent work')
  await process.write('after-close\n', false, AbortSignal.timeout(1000))
  const retained = await until(() => process.read(), page => page.screen!.lines.join('\n').includes('[after-close]'))
  assert.equal(retained.screen!.lines.join('\n').match(/\[human\]/g)?.length, 1)
})

// Incident 2026-10-18: an agent typed into the person's shared terminal by
// driving the terminal's page in the shared browser, and lost it when the
// page moved to another port. It types through the terminal's owner instead,
// sees the screen it answers with, and never while the person holds control.
test('an agent types into a shared terminal through its owner, sees its screen and waits while the person is typing in it', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'berry-terminal-agent-'))
  const computer = new LocalComputerResource('computer', environment, clock)
  const program = `process.stdin.setRawMode(true); process.stdout.write('READY'); process.stdin.on('data', x => process.stdout.write('<' + x.toString().trim() + (x.toString().includes('\\n') ? ' LF' : '') + '>'))`
  const process = await computer.start({command: globalThis.process.execPath, args: ['-e', program], cwd: directory, timeout: 16000, bytes: 1048576, terminal: {cols: 80, rows: 24}})
  const site = await terminalView(process, clock, Logger.silent())
  t.after(async () => {await site.close(); await process.stop(); await process.done; await rm(directory, {recursive: true, force: true})})
  await until(() => process.read(), page => page.screen!.lines[0]!.startsWith('READY'))
  assert.equal(site.input(), undefined, 'Nobody has typed yet')
  await site.type({chars: 'ls', keys: ['Enter']}, AbortSignal.timeout(5000))
  assert.match((await process.read()).screen!.lines[0]!, /READY<ls>/, 'The agent sees what its keys did once the screen settles')
  assert.equal(site.input()?.by, 'agent')
  const send = (input: unknown) => fetch(site.url + 'api/resource', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(input)})
  assert.equal(site.held(), false, 'Watching holds nothing')
  const held = await (await send({operation: 'claim', client: 'person'})).json()
  assert.equal(site.held(), true)
  await assert.rejects(site.type({chars: 'rm', keys: ['Enter']}, AbortSignal.timeout(5000)), /is typing in this terminal/)
  assert.equal((await send({operation: 'write', token: held.token, sequence: 1, chars: 'mine\r'})).status, 200)
  await until(() => process.read(), page => page.screen!.lines[0]!.includes('<mine>'))
  assert.equal(site.input()?.by, 'person', 'The person typed last')
  assert.doesNotMatch((await process.read()).screen!.lines[0]!, /<rm>/, 'Nothing the agent tried while the person held control was typed')
  assert.equal((await send({operation: 'release', token: held.token})).status, 200)
  assert.equal(site.held(), false, 'Who typed last is not a hold')
  await site.type({chars: 'pwd', keys: ['Enter']}, AbortSignal.timeout(5000))
  assert.match((await process.read()).screen!.lines[0]!, /<mine><pwd>/, 'The agent types again once the person stops')
  // A line break is pressed as Enter, as a terminal does with pasted text.
  await site.type({chars: 'eol\n'}, AbortSignal.timeout(5000))
  assert.match((await process.read()).screen!.lines[0]!, /<eol>$/)
})

// The person's view waits for the next screen instead of reading it on a
// timer: it is answered as soon as the screen moves, and a quiet second
// answers too. Incident 2026-10-18: a screen read every quarter second made
// the person's typing lag.
test('a terminal view is answered as soon as its screen changes, and after a quiet second when it does not', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'berry-terminal-observe-'))
  const computer = new LocalComputerResource('computer', environment, clock)
  const program = `process.stdin.setRawMode(true); process.stdout.write('READY'); process.stdin.on('data', x => process.stdout.write(x.toString()))`
  const process = await computer.start({command: globalThis.process.execPath, args: ['-e', program], cwd: directory, timeout: 16000, bytes: 1048576, terminal: {cols: 80, rows: 24}})
  const site = await terminalView(process, clock, Logger.silent())
  t.after(async () => {await site.close(); await process.stop(); await process.done; await rm(directory, {recursive: true, force: true})})
  await until(() => process.read(), page => page.screen!.lines[0]!.startsWith('READY'))
  const read = async (after?: number) => (await fetch(site.url + 'api/resource' + (after === undefined ? '' : '?after=' + after))).json()
  const first = await read()
  let started = Date.now()
  const quiet = await read(first.cursor)
  assert.equal(quiet.cursor, first.cursor)
  assert.ok(Date.now() - started >= 900 && Date.now() - started < 3000, 'A quiet screen answers after about a second')
  started = Date.now()
  const waiting = read(first.cursor)
  await site.type({chars: 'MOVED'}, AbortSignal.timeout(5000))
  const moved = await waiting
  assert.ok(moved.cursor > first.cursor && moved.screen.lines[0].includes('MOVED'))
  assert.ok(Date.now() - started < 900, 'A moving screen answers at once')
  assert.equal((await fetch(site.url + 'api/resource?after=x')).status >= 400, true)
})
