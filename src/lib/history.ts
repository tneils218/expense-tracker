// URL là "external store" dùng chung cho router và bộ lọc.
// history.pushState không phát sự kiện → tự phát URL_CHANGE để useSyncExternalStore biết.

const URL_CHANGE = 'urlchange'

export function subscribeUrl(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(URL_CHANGE, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(URL_CHANGE, onChange)
  }
}

export function navigate(url: string, { replace = false } = {}): void {
  if (replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
  window.dispatchEvent(new Event(URL_CHANGE))
}
