// Secure documents have the asynchronous Clipboard API. Embedded documents
// without that permission can still copy a selection during a user gesture.
export async function setStringAsync(text: string): Promise<boolean> {
  try {await navigator.clipboard.writeText(text); return true} catch {
    const field = document.createElement('textarea'), previous = document.activeElement
    field.value = text
    field.style.position = 'fixed'
    field.style.opacity = '0'
    document.body.append(field)
    try {field.select(); return document.execCommand('copy')}
    finally {field.remove(); if (previous instanceof HTMLElement) previous.focus({preventScroll: true})}
  }
}
