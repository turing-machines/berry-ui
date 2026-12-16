// Reserve the window during the gesture, before a provider round trip.
export async function openBrowserLink(target: string | (() => Promise<string>)): Promise<void> {
  if (typeof target === 'string') {window.open(target, '_blank', 'noopener,noreferrer'); return}
  const popup = window.open('about:blank', '_blank', 'popup')
  if (!popup) throw new Error('Allow pop-ups for Berry, then try again.')
  popup.opener = null
  try {popup.location.replace(await target())}
  catch (error) {popup.close(); throw error}
}
