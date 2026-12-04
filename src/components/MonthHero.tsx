import type { MonthBudget } from '../lib/dashboard'
import { formatVND } from '../lib/format'
import { ROUTES } from '../lib/routes'
import { focusRing } from '../lib/styles'
import { Link } from './Link'

interface Props {
  budget: MonthBudget
  /** Ví dụ "tháng 12" */
  monthName: string
}

/** Câu hỏi chính khi mở app: tháng này còn bao nhiêu, và mỗi ngày còn chi được bao nhiêu. */
export function MonthHero({ budget, monthName }: Props) {
  const { income, expense, saved, remaining, spentPercent, daysLeft, dailyAllowance } = budget
  const negative = remaining < 0

  return (
    <section aria-labelledby="hero-title" className="space-y-5 py-2">
      <div>
        <h2 id="hero-title" className="text-base font-medium text-gray-600">
          Còn lại trong {monthName}
        </h2>
        {/* Số lớn: chữ số tỷ lệ (không tabular), cùng họ font với giao diện */}
        <p className={`mt-1 text-5xl font-semibold tracking-tight sm:text-6xl ${negative ? 'text-expense' : 'text-gray-900'}`}>
          {negative ? '−' : ''}
          {formatVND(Math.abs(remaining))}
        </p>
      </div>

      {spentPercent !== null && (
        <div className="max-w-xl space-y-2">
          <div
            role="meter"
            aria-label={`Đã chi ${spentPercent}% số thu ${monthName}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={spentPercent}
            className="h-2.5 overflow-hidden rounded-full bg-chart-track"
          >
            <div className="h-full rounded-full bg-chart-expense" style={{ width: `${spentPercent}%` }} />
          </div>
          <p className="text-sm text-gray-600">
            Đã chi <span className="font-medium text-gray-900">{formatVND(expense)}</span> trên{' '}
            <span className="font-medium text-gray-900">{formatVND(income)}</span> thu ({spentPercent}%)
          </p>
        </div>
      )}

      {saved > 0 && (
        <p className="max-w-xl text-sm text-gray-600">
          Đã để dành <span className="font-medium text-accent">{formatVND(saved)}</span> cho mục tiêu tiết kiệm, đã trừ khỏi số còn lại.
        </p>
      )}

      <p className="max-w-xl text-gray-700">
        {dailyAllowance !== null ? (
          <>
            Còn {daysLeft} ngày. Chi tối đa khoảng{' '}
            <span className="font-semibold text-gray-900">{formatVND(dailyAllowance)}</span> mỗi ngày để cuối tháng không
            âm.
          </>
        ) : negative ? (
          <>Đã chi vượt số thu {formatVND(-remaining)}. Còn {daysLeft} ngày trong tháng.</>
        ) : income === 0 ? (
          <>
            Chưa có khoản thu nào trong {monthName}.{' '}
            <Link href={ROUTES.expenses} className={`rounded font-medium text-accent underline-offset-2 hover:underline ${focusRing}`}>
              Thêm khoản thu
            </Link>{' '}
            để biết mỗi ngày còn chi được bao nhiêu.
          </>
        ) : (
          <>Đã chi hết số thu của tháng.</>
        )}
      </p>
    </section>
  )
}
