import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import type { BudgetStatus } from '../lib/budget'
import { formatVND } from '../lib/format'

/** Trạng thái ngân sách bằng icon + chữ (không chỉ dựa vào màu): còn bao nhiêu / sắp hết / vượt bao nhiêu. */
export function BudgetStatusText({ status }: { status: BudgetStatus }) {
  const base = 'inline-flex items-center gap-1 text-sm'
  switch (status.level) {
    case 'over':
      return (
        <span className={`${base} font-medium text-expense`}>
          <CircleAlert size={14} aria-hidden="true" /> Vượt {formatVND(-status.remaining)}
        </span>
      )
    case 'warning':
      return (
        <span className={`${base} font-medium text-warning`}>
          <TriangleAlert size={14} aria-hidden="true" /> {status.remaining === 0 ? 'Đã dùng hết' : `Sắp hết, còn ${formatVND(status.remaining)}`}
        </span>
      )
    case 'ok':
      return (
        <span className={`${base} text-gray-600`}>
          <CircleCheck size={14} aria-hidden="true" className="text-income" /> Còn {formatVND(status.remaining)}
        </span>
      )
    default: {
      const unreachable: never = status.level
      return unreachable
    }
  }
}
