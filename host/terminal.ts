import {readFile} from 'node:fs/promises'
import {View} from '../../server/view.ts'
import type {ProcessHandle} from '../../adapters/process/contract.ts'
import type {Clock} from '../../runtime/time/clock.ts'
import {terminalControl} from '../../adapters/terminal/control.ts'
import {uiContext} from '../shared/document-context.ts'
import type {Logger} from '../../utils/log.ts'

export async function terminalView(process: ProcessHandle, clock: Clock, log: Logger) {
  const control = terminalControl(process, clock)
  // The host's presentation context themes the page as it does every UI document.
  const view = new View({index: '/index.html', clientScript: uiContext, files: [
    {path: '/index.html', mimeType: 'text/html', bytes: await readFile(new URL('./terminal.html', import.meta.url))},
    {path: '/xterm.js', mimeType: 'application/javascript', bytes: await readFile(new URL('./dist/xterm.js', import.meta.url))},
    {path: '/xterm.css', mimeType: 'text/css', bytes: await readFile(new URL('./dist/xterm.css', import.meta.url))},
    {path: '/addon-fit.js', mimeType: 'application/javascript', bytes: await readFile(new URL('./dist/addon-fit.js', import.meta.url))},
  ], call: async () => {throw new Error('A terminal view exposes no runtime invocations')},
    inspect: () => {throw new Error('Use the terminal resource')},
    resource: control,
  }, log)
  try {return {url: await view.listen(), input: control.input, held: control.held, type: control.type, close: async () => {await control.close(); await view.close()}}}
  catch (error) {await control.close(); await view.close(); throw error}
}
