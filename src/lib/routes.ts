export const ROUTES = {
  dashboard: '/',
  expenses: '/chi-tieu',
  history: '/lich-su',
  debts: '/no',
  recurring: '/dinh-ky',
  budgets: '/ngan-sach',
  savings: '/tiet-kiem',
} as const

export type RouteName = keyof typeof ROUTES
export type RoutePath = (typeof ROUTES)[RouteName]

export const ROUTE_LABELS: Record<RouteName, string> = {
  dashboard: 'Tổng quan',
  expenses: 'Chi tiêu',
  history: 'Lịch sử',
  debts: 'Nợ',
  recurring: 'Định kỳ',
  budgets: 'Ngân sách',
  savings: 'Tiết kiệm',
}

/** pathname → tên route; đường dẫn lạ → null (trang 404) */
export function matchRoute(pathname: string): RouteName | null {
  // Bỏ dấu "/" thừa ở cuối: "/no/" cũng là "/no"
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  for (const [name, routePath] of Object.entries(ROUTES)) {
    if (routePath === path && isRouteName(name)) return name
  }
  return null
}

function isRouteName(v: string): v is RouteName {
  return Object.hasOwn(ROUTES, v)
}
