import type { GoalContribution } from '../types/goal'
import type { ReactNode } from 'react'
import { CashflowChart } from '../components/charts/CashflowChart'
import { SpendingTrendChart } from '../components/charts/SpendingTrendChart'
import { CategoryBreakdown } from '../components/CategoryBreakdown'
import { Link } from '../components/Link'
import { MonthHero } from '../components/MonthHero'
import { TransactionRow } from '../components/TransactionRow'
import {
  addMonths,
  cumulativeExpense,
  daysInMonth,
  expenseByCategory,
  monthBudget,
  monthlyCashflow,
  recentTransactions,
} from '../lib/dashboard'
import { budgetRows, type BudgetStatus } from '../lib/budget'
import { debtProgress, debtsOf, sortDebts, summarizeDebts } from '../lib/debt'
import { formatDate, formatDayHeading, formatVND, todayISO, toMonthKey } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { ROUTES } from '../lib/routes'
import { focusRing } from '../lib/styles'
import type { Budget } from '../types/budget'
import type { Debt } from '../types/debt'
import type { ExpenseCategory, Transaction } from '../types/transaction'

interface Props {
  transactions: readonly Transaction[]
  /** Lần góp / rút tiết kiệm: trừ vào "Còn lại trong tháng" */
  contributions: readonly GoalContribution[]
  debts: readonly Debt[]
  debtNames: ReadonlyMap<string, string>
  budgets: readonly Budget[]
}

const linkClass = `rounded text-sm font-medium text-accent underline-offset-2 hover:underline ${focusRing}`

/** Khung phụ: viền mảnh, không đổ bóng — khối chính (MonthHero) thì không đóng khung. */
function Panel({ id, title, note, action, children }: {
  id: string
  title: string
  note?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border border-gray-200 bg-surface p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id={id} className="font-semibold">
            {title}
          </h2>
          {note && <p className="text-sm text-gray-500">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function DashboardPage({ transactions, contributions, debts, debtNames, budgets }: Props) {
  const today = todayISO()
  const month = toMonthKey(today)
  const monthNumber = Number(month.slice(5))
  const dayOfMonth = Number(today.slice(8, 10))

  const budget = monthBudget(transactions, today, contributions)
  const current = cumulativeExpense(transactions, month, dayOfMonth)
  const previous = cumulativeExpense(transactions, addMonths(month, -1))
  const spentSoFar = current.at(-1) ?? 0
  const prevSameDay = previous[Math.min(dayOfMonth, previous.length) - 1] ?? 0
  const diff = spentSoFar - prevSameDay

  // Khoản cho vay không phải nợ của mình → khối chính chỉ tính 'owe', số người khác còn nợ hiện một dòng riêng
  const owed = debtsOf(debts, 'owe')
  const debtTotals = summarizeDebts(owed, transactions, today)
  const receivable = summarizeDebts(debtsOf(debts, 'lent'), transactions, today).remaining
  const openDebts = sortDebts(owed, transactions, today)
    .map((debt) => ({ debt, progress: debtProgress(debt, transactions, today) }))
    .filter(({ progress }) => !progress.isPaidOff)
  const overdueCount = openDebts.filter(({ progress }) => progress.isOverdue).length
  const recent = recentTransactions(transactions, 5)
  const budgetStatuses = new Map<ExpenseCategory, BudgetStatus>()
  for (const row of budgetRows(budgets, transactions, month)) if (row.status) budgetStatuses.set(row.category, row.status)

  return (
    <>
      <title>Tổng quan · Quản lý chi tiêu</title>
      {/* Khối "còn lại" mở đầu trang nên tiêu đề trang chỉ dành cho trình đọc màn hình */}
      <h1 className="sr-only">Tổng quan</h1>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <MonthHero budget={budget} monthName={`tháng ${monthNumber}`} />

        <Panel id="debt-overview" title="Nợ cần trả" action={<Link href={ROUTES.debts} className={linkClass}>Quản lý nợ</Link>}>
          {openDebts.length === 0 ? (
            <p className="text-sm text-gray-500">
              {owed.length === 0 ? 'Chưa có khoản nợ nào.' : 'Đã trả xong mọi khoản nợ.'}
            </p>
          ) : (
            <>
              <p className="text-2xl font-semibold text-expense">{formatVND(debtTotals.remaining)}</p>
              <p className="text-sm text-gray-600">
                còn phải trả, {openDebts.length} khoản
                {overdueCount > 0 && <span className="font-medium text-expense">, {overdueCount} khoản quá hạn</span>}
              </p>
              <ul className="mt-3 divide-y divide-gray-100 text-sm">
                {openDebts.slice(0, 3).map(({ debt, progress }) => (
                  <li key={debt.id} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{debt.creditor}</span>
                      <span className={progress.isOverdue ? 'text-expense' : 'text-gray-500'}>
                        {debt.dueDate ? `${progress.isOverdue ? 'Quá hạn' : 'Hạn'} ${formatDate(debt.dueDate)}` : 'Không có hạn'}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatVND(progress.remaining)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {receivable > 0 && (
            <p className="mt-3 flex justify-between gap-3 border-t border-gray-100 pt-3 text-sm">
              <Link href={`${ROUTES.debts}?loai=cho-vay`} className={linkClass}>
                Người khác còn nợ bạn
              </Link>
              <span className="font-medium tabular-nums text-income">{formatVND(receivable)}</span>
            </p>
          )}
        </Panel>

        <Panel id="cashflow" title="Thu và chi" note="6 tháng gần nhất">
          <CashflowChart data={monthlyCashflow(transactions, month, 6)} />
        </Panel>

        <Panel
          id="by-category"
          title="Chi theo danh mục"
          note={`Tháng ${monthNumber}`}
          action={<Link href={ROUTES.budgets} className={linkClass}>Ngân sách</Link>}
        >
          <CategoryBreakdown totals={expenseByCategory(transactions, month)} budgets={budgetStatuses} />
        </Panel>

        <Panel id="trend" title="Nhịp chi tiêu" note="Chi cộng dồn theo ngày">
          <p className="mb-4 text-sm text-gray-700">
            Đến ngày {dayOfMonth} đã chi <span className="font-semibold text-gray-900">{formatVND(spentSoFar)}</span>
            {previous.length > 0 && prevSameDay + spentSoFar > 0 && (
              <>
                , {diff === 0 ? 'bằng' : diff > 0 ? 'nhiều hơn' : 'ít hơn'}
                {diff !== 0 && <span className="font-semibold text-gray-900"> {formatVND(Math.abs(diff))}</span>} so với cùng
                kỳ tháng trước
              </>
            )}
            .
          </p>
          <SpendingTrendChart current={current} previous={previous} days={daysInMonth(month)} />
        </Panel>

        <Panel id="recent" title="Giao dịch gần đây" action={<Link href={ROUTES.expenses} className={linkClass}>Xem tất cả</Link>}>
          {recent.length === 0 ? (
            <p className="text-sm text-gray-500">
              Chưa có giao dịch nào.{' '}
              <Link href={ROUTES.expenses} className={linkClass}>
                Thêm giao dịch đầu tiên
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recent.map((tx) => (
                <li key={tx.id}>
                  <TransactionRow tx={tx} label={transactionLabel(tx, debtNames)} detail={formatDayHeading(tx.date, today)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
