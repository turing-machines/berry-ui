import {uiContext} from '../shared/document-context.ts'
import {reconcileData} from './ui-data.ts'

// Optional document presentation SDK. Transport requests only the enclosing view's
// bounded bridge; there is no owner credential or ambient conversation here.
export function uiClient(transport: 'parent' | 'browser' = 'parent'): string {return (transport === 'parent' ? uiContext : '') + `;(() => {
  let attachmentRenderer, dragDrop, dropConnection;
  const request = ${transport === 'browser' ? `command => import(new URL('berry-ui-browser.js', location.href).href).then(module => module.request(command))` : `(command, timeout = 35000) => new Promise((resolve, reject) => {
    if (parent === window) { reject(Error('Open this interface inside Berry')); return; }
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(Error(command.operation === 'attach_files' ? 'Adding files timed out. Your saved attachments are unchanged.' : 'Delivery unconfirmed; inspect pending actions in Berry')); }, timeout);
    channel.port1.onmessage = event => {
      clearTimeout(timer); channel.port1.close();
      if (event.data.error) reject(Error(event.data.error)); else resolve(event.data.result);
    };
    parent.postMessage({protocol: 'berry.ui/1', command}, '*', [channel.port2]);
  })`};
  let current, opening;
  const observers = new Set();
  const observe = (observer, value) => observer.tail = observer.tail.then(() => current === value ? observer.next(value) : undefined)
    .catch(error => {if (current === value) observer.error(error);});
  const accept = value => {
    if (!value?.source || current && (value.source.surface !== current.source.surface || value.source.revision <= current.source.revision)) return;
    current = value;
    for (const observer of observers) void observe(observer, value);
  };
  const ready = () => current ? Promise.resolve(current) : opening ??= request({operation:'document'}).then(value => {accept(value); return current;});
  addEventListener('message', event => {
    if (event.source === parent && event.data?.protocol === 'berry.ui.context/1' && event.data.document) accept(event.data.document);
  });
  const sendAt = (value, command, timeout) => request({operation:'revision', source:value.source, command}, timeout);
  const send = async (command, timeout, source) => {const captured = source ? {source} : current; await ready(); return sendAt(captured ?? current, command, timeout);};
  const observeDocument = async (next, error = cause => console.error(cause)) => {
    await ready();
    const observer = {next, error, tail:Promise.resolve()};
    observers.add(observer);
    await observe(observer, current);
    return () => observers.delete(observer);
  };
  window.berryUI = Object.freeze({
    reconcile: ${reconcileData.toString()},
    observeDocument,
    observeDraft: (name, next, error) => observeDocument(async value => {
      const saved = await sendAt(value, {operation:'read_draft', name});
      if (current === value) await next(saved, value);
    }, error),
    renderAttachments: (element, props) => (attachmentRenderer ??= import(new URL('berry-attachments.js', location.href).href)).then(module => module.renderAttachments(element, props)),
    readAttachment: part => send({operation: 'read_attachment', reference: {kind: 'file', part}}, 300000),
    attachFiles: files => send({operation: 'attach_files', ...(files === undefined ? {} : {files: Array.from(files, file => ({file, filename: file.name}))})}, 300000),
    dropTarget: async (element, options) => {
      const module = await (dragDrop ??= import(new URL('berry-drag-drop.js', location.href).href));
      if (!dropConnection && parent !== window) {
        const channel = new MessageChannel();
        dropConnection = module.dragDrop(document).connect(channel.port1);
        parent.postMessage({protocol: 'berry.ui/1', command: {operation: 'drop_targets'}}, '*', [channel.port2]);
        addEventListener('pagehide', dropConnection, {once: true});
      }
      return module.dropTarget(element, {
        accepts: offer => options.enabled() && offer.operations.includes('copy') && offer.kinds.some(kind => kind === 'files' || kind === 'workspace') ? 'copy' : undefined,
        hover: operation => {if (operation) element.setAttribute('data-drag', ''); else element.removeAttribute('data-drag');},
        error: error => options.onError?.(error),
        drop: data => options.onDrop(() => send({operation: 'attach_files', ...('token' in data ? {token: data.token} : {files: data.files})}, 300000))
      });
    },
    presentation: Object.freeze({pin: active => send({operation: 'presentation', active}),
      update: value => send({operation: 'presentation', ...value})}),
    audio: Object.freeze({
      inspect: () => send({operation: 'audio', action: 'inspect'}),
      connect: () => send({operation: 'audio', action: 'connect'}),
      mute: muted => send({operation: 'audio', action: 'mute', muted}),
      close: () => send({operation: 'audio', action: 'close'})
    }),
    history: (options = {}) => send({...options, operation: 'history'}),
    openReference: reference => send({operation: 'open_reference', reference}),
    describeReference: reference => send({operation: 'describe_reference', reference}),
    setting: (id, target = '', command = {action: 'read'}) => send({operation: 'setting', id, target, command}),
    connector: (applicationId, action = 'read', accountId) => send({operation: 'connector', applicationId, action,
      ...(accountId === undefined ? {} : {accountId})}, 65000),
    fileURL: (interactionId, root) => {
      if (!/^ui:[a-f0-9]{64}$/.test(interactionId) || !/^sha256:[a-f0-9]{64}$/.test(root)) throw Error('Invalid UI output file');
      return new URL('files/' + encodeURIComponent(interactionId) + '/' + encodeURIComponent(root), location.href).href;
    },
    readDraft: (name, source) => send({operation: 'read_draft', name}, undefined, source),
    writeDraft: (name, version, value, source) => send({operation: 'write_draft', name, version, value}, undefined, source),
    saveDraft: (name, value, source) => send({operation: 'save_draft', name, value}, undefined, source),
    interactions: (after = '') => send({operation: 'interactions', after}),
    inspectInteraction: interactionId => send({operation: 'inspect_interaction', interactionId}),
    pending: () => send({operation: 'pending'}),
    submit: (action, input, requestId = crypto.randomUUID()) => send({operation: 'submit', action, input, requestId}),
    retry: requestId => send({operation: 'retry', requestId}),
    inspect: requestId => send({operation: 'inspect', requestId}),
    acknowledge: requestId => send({operation: 'acknowledge', requestId})
  });
})();`}
