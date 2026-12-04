import { useSyncExternalStore } from 'react'
import { subscribeUrl } from '../lib/history'
import { matchRoute, type RouteName } from '../lib/routes'

const getPathname = () => window.location.pathname

/** Route hiện tại theo pathname, null nếu không khớp trang nào. */
export function useRoute(): RouteName | null {
  return matchRoute(useSyncExternalStore(subscribeUrl, getPathname))
}
