import type { BudgetStatus } from '../lib/budget'
import type { CategoryTotal } from '../lib/dashboard'
import { formatVND } from '../lib/format'
import { CATEGORY_LABELS } from '../lib/labels'
import type { ExpenseCategory } from '../types/transaction'
import { BudgetStatusText } from './BudgetStatusText'

interface Props {
  totals: readonly CategoryTotal[]
  /** Trạng thái ngân sách của các danh mục đã đặt hạn mức */
  budgets?: ReadonlyMap<ExpenseCategory, BudgetStatus>
}

// Cột ngang xếp hạng, một màu (skill dataviz: so sánh độ lớn giữa các phần, lớn nhất trước).
// Mỗi hàng có tên + số tiền bằng chữ → không cần chú giải, và danh sách chính là "bảng" dữ liệu.
export function CategoryBreakdown({ totals, budgets }: Props) {
  if (totals.length === 0) {
    return <p className="py-4 text-sm text-gray-500">Tháng này chưa có khoản chi nào.</p>
  }

  const max = Math.max(...totals.map((t) => t.amount))

  return (
    <ul className="space-y-3">
      {totals.map((t) => {
        const label = CATEGORY_LABELS[t.category]
        const status = budgets?.get(t.category)
        return (
          <li key={t.category} title={`${label}: ${formatVND(t.amount)} (${t.share}%)`}>
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-gray-900">{label}</span>
              <span className="tabular-nums text-gray-900">
                {formatVND(t.amount)} <span className="inline-block w-10 text-right text-gray-500">{t.share}%</span>
              </span>
            </div>
            {/* Thanh chỉ để nhìn; số liệu đã có ở dòng chữ phía trên */}
            <div aria-hidden="true" className="mt-1 h-3">
              <div className="h-full rounded-r bg-accent/85" style={{ width: `${(t.amount / max) * 100}%` }} />
            </div>
            {/* Thanh ở trên so các danh mục với nhau; ngân sách chỉ ghi bằng chữ để không trộn hai thang đo */}
            {status && (
              <p className="mt-1">
                <BudgetStatusText status={status} />
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
