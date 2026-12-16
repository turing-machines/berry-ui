// One navigation owner for browser and native wrappers. Posted custody belongs
// in form fields, never a URL, shared HTML asset or client-side fetch copy.
// Keep this function self-contained: native hosts execute it in their page.
// The browser retains a real form submission, including its type, for reload.
export function navigateSite(target: HTMLIFrameElement | Window, url: string, fields?: Readonly<Record<string, string>>): void {
  const frame = 'ownerDocument' in target ? target : undefined
  if (!fields) {if (frame) frame.src = url; else (target as Window).location.href = url; return}
  if (frame && !frame.name) throw new Error('A posted interface requires a named frame')
  const document = frame ? frame.ownerDocument : (target as Window).document, form = document.createElement('form')
  form.hidden = true; form.method = 'POST'; form.action = url; form.target = frame ? frame.name : '_self'
  for (const [name, value] of Object.entries(fields)) {
    const field = document.createElement('input')
    field.type = 'hidden'; field.name = name; field.value = value; form.append(field)
  }
  document.body.append(form)
  try {form.submit()} finally {form.remove()}
}
