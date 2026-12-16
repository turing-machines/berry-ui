import {reconcileData} from '../host/ui-data.ts'

// One static document owns one disposable workspace. Its renderer uses the
// ordinary document API. All sample data dies with the iframe.
const initial = JSON.parse(document.getElementById('ui-spec').textContent)
const drafts = new Map()
const readDraft = name => drafts.get(name) ?? {version: 0, value: null}
const setting = {label: 'Notifications', description: 'Delivery frequency in this example', value: 'daily',
  options: [{value: 'daily', label: 'Daily'}, {value: 'weekly', label: 'Weekly'}], revision: '0', actions: [], disabled: false}
let account = null

window.berryUI = Object.freeze({
  reconcile: reconcileData,
  pending: async () => [],
  async observeDraft(name, apply) {await apply(readDraft(name), {initial})},
  readDraft: async name => readDraft(name),
  async saveDraft(name, value) {
    const saved = {version: readDraft(name).version + 1, value: structuredClone(value)}
    drafts.set(name, saved)
    return saved
  },
  async setting(id, target, command = {action: 'read'}) {
    if (command.action === 'set') {
      if (command.revision !== setting.revision || !setting.options.some(option => option.value === command.value))
        throw new Error('Choose a current notification option')
      setting.value = command.value
      setting.revision = String(Number(setting.revision) + 1)
    } else if (command.action !== 'read') throw new Error('Unknown sample setting action')
    return {...setting, id, target}
  },
  async connector(id, action = 'read') {
    switch (action) {
      case 'read': break
      case 'connect':
        account = {id: 'sample', name: 'Sample account', status: {label: 'Connected'}, allowed: true, disconnect: true, reconnect: false}
        break
      case 'disconnect':
        account = null
        break
      case 'enable':
      case 'disable':
        if (!account) throw new Error('Connect the sample account first')
        account = {...account, allowed: action === 'enable'}
        break
      default: throw new Error('Unknown sample connection action')
    }
    return {application: {id, name: id, description: 'Try connecting a sample account.', icon: null},
      available: !account, disabled: false, connections: account ? [account] : [], error: ''}
  },
  async describeReference() {return {status: {label: 'Completed'}}},
  async openReference() {
    const dialog = document.createElement('dialog'), heading = document.createElement('h2')
    const summary = document.createElement('p'), close = document.createElement('button')
    heading.textContent = initial.elements[initial.root].props.title
    dialog.setAttribute('aria-label', heading.textContent)
    summary.textContent = 'Sample session · The design review is complete and the findings are ready to share.'
    close.textContent = 'Close'
    close.onclick = () => dialog.close()
    dialog.append(heading, summary, close)
    dialog.addEventListener('close', () => dialog.remove(), {once: true})
    document.body.append(dialog)
    dialog.showModal()
  },
})
