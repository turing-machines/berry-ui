export function onResume(listener: () => void): () => void {
  const visible = () => {if (document.visibilityState === 'visible') listener()}
  window.addEventListener('online', listener)
  window.addEventListener('focus', visible)
  document.addEventListener('visibilitychange', visible)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('focus', visible)
    document.removeEventListener('visibilitychange', visible)
  }
}
