import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { navigate } from '../lib/history'

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string
}

/** <a> thật (mở tab mới, copy link vẫn được) nhưng click thường thì chuyển trang không tải lại. */
export function Link({ href, onClick, ...rest }: Props) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
    if (e.defaultPrevented || modified || rest.target === '_blank') return
    e.preventDefault()
    navigate(href)
    window.scrollTo({ top: 0 })
  }
  return <a href={href} onClick={handleClick} {...rest} />
}
