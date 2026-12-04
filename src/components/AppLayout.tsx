import type { ReactNode } from 'react'
import { ROUTE_LABELS, ROUTES, type RouteName } from '../lib/routes'
import { colorTransition, focusRing } from '../lib/styles'
import type { User } from '../types/auth'
import { Link } from './Link'
import { ThemeToggle } from './ThemeToggle'

interface Props {
  user: User
  current: RouteName | null
  onLogout: () => Promise<void>
  children: ReactNode
}

const NAV: readonly RouteName[] = ['dashboard', 'expenses', 'history', 'budgets', 'savings', 'debts', 'recurring']

export function AppLayout({ user, current, onLogout, children }: Props) {
  return (
    <div className="min-h-dvh">
      {/* Sticky: luôn thấy menu khi cuộn. Nền hơi trong + blur để nội dung lướt bên dưới vẫn nhìn ra.
          z-30: trên lịch chọn ngày (z-20) và tooltip biểu đồ (z-10). */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
          <Link href={ROUTES.dashboard} className={`flex items-center gap-2 rounded py-3 font-semibold ${focusRing}`}>
            <span aria-hidden="true" className="grid size-7 place-items-center rounded-md bg-accent text-sm font-bold text-on-accent">
              ₫
            </span>
            Quản lý chi tiêu
          </Link>

          {/* Mobile: 7 mục không vừa một hàng → cuộn ngang (ẩn thanh cuộn), tràn sát mép màn hình */}
          <nav
            aria-label="Trang"
            className="order-last -mx-4 -mb-px w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto sm:px-0"
          >
            <ul className="flex gap-4 whitespace-nowrap sm:gap-5">
              {NAV.map((name) => {
                const active = current === name
                return (
                  <li key={name}>
                    {/* Gạch chân ở trang hiện tại; aria-current cho trình đọc màn hình */}
                    <Link
                      href={ROUTES[name]}
                      aria-current={active ? 'page' : undefined}
                      className={`block border-b-2 py-3 text-sm font-medium ${colorTransition} ${focusRing} ${
                        active ? 'border-accent text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      {ROUTE_LABELS[name]}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2 py-3 text-sm sm:gap-3">
            <ThemeToggle />
            <span className="hidden text-gray-600 sm:inline">{user.name}</span>
            <button
              type="button"
              onClick={onLogout}
              className={`rounded px-1 font-medium text-accent hover:underline ${colorTransition} ${focusRing}`}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  )
}
