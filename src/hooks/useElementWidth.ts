import { useState } from 'react'

/**
 * Bề ngang của một phần tử, cập nhật khi đổi kích thước (để SVG vẽ đúng pixel, chữ không bị méo).
 * Dùng ref callback có cleanup (React 19) thay cho useEffect.
 */
export function useElementWidth<T extends HTMLElement>(fallback = 600): [(el: T | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0)
  const ref = (el: T | null) => {
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }
  return [ref, width || fallback]
}
