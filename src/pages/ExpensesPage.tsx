import { CalendarClock } from 'lucide-react'
import { Filters } from '../components/Filters'
import { Link } from '../components/Link'
import { SummaryCards } from '../components/SummaryCards'
import { TransactionForm } from '../components/TransactionForm'
import { TransactionList } from '../components/TransactionList'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { availableMonths, filterTransactions } from '../lib/filter'
import { monthLabel } from '../lib/dashboard'
import { formatDate, formatVND, toMonthKey, todayISO } from '../lib/format'
import { upcomingThisMonth } from '../lib/recurring'
import { ROUTES } from '../lib/routes'
import { focusRing } from '../lib/styles'
import { summarize } from '../lib/summary'
import type { Recurring } from '../types/recurring'
import type { Transaction, TransactionInput } from '../types/transaction'

interface Props {
  transactions: readonly Transaction[]
  recurring: readonly Recurring[]
  debtNames: ReadonlyMap<string, string>
  onAdd: (input: TransactionInput) => Promise<string | null>
  onDelete: (id: string) => Promise<void>
  onEdit: (id: string, input: TransactionInput) => Promise<string | null>
}

export function ExpensesPage({ transactions, recurring, debtNames, onAdd, onDelete, onEdit }: Props) {
  // Bộ lọc chỉ thuộc trang này → hook đặt ở đây, không cần đưa lên App.
  const [filters, setFilters] = useUrlFilters()
  const filtered = filterTransactions(transactions, filters)
  const scope = filters.month ? `Số liệu ${monthLabel(filters.month).toLowerCase()}` : 'Số liệu mọi thời gian'
  const today = todayISO()
  // Khoản định kỳ chỉ thành giao dịch vào đúng ngày → nói rõ phần chưa được tính, tránh tưởng số dư bị sai
  const upcoming = !filters.month || filters.month === toMonthKey(today) ? upcomingThisMonth(recurring, today) : []
  const emptyMessage =
    transactions.length === 0
      ? 'Chưa có giao dịch nào. Thêm khoản thu hoặc chi đầu tiên bằng form ở trên.'
      : 'Không có giao dịch khớp bộ lọc. Đổi tháng, danh mục hoặc xóa bộ lọc.'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Chi tiêu · Quản lý chi tiêu</title>
      <div>
        <h1 className="text-2xl font-bold">Chi tiêu</h1>
        <p className="text-gray-600">{scope}</p>
      </div>
      <SummaryCards summary={summarize(filtered)} />
      {upcoming.length > 0 && (
        <aside aria-label="Khoản định kỳ sắp tới" className="flex gap-3 rounded-xl border border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600">
          <CalendarClock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-gray-400" />
          <div className="space-y-1">
            <p>
              Chưa tính {upcoming.length} khoản định kỳ sắp đến hạn trong tháng này. Giao dịch sẽ tự được tạo vào đúng ngày.
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {upcoming.map(({ rule, date }) => (
                <li key={rule.id}>
                  {rule.name}{' '}
                  <span className={`font-medium tabular-nums ${rule.kind === 'income' ? 'text-income' : 'text-expense'}`}>
                    {rule.kind === 'income' ? '+' : '−'}
                    {formatVND(rule.amount)}
                  </span>{' '}
                  ngày {formatDate(date)}
                </li>
              ))}
            </ul>
            <Link href={ROUTES.recurring} className={`inline-block rounded font-medium text-accent hover:underline ${focusRing}`}>
              Xem khoản định kỳ
            </Link>
          </div>
        </aside>
      )}
      <TransactionForm onSubmit={onAdd} />
      <section aria-labelledby="tx-heading" className="space-y-3">
        <h2 id="tx-heading" className="text-lg font-semibold">
          Giao dịch
        </h2>
        <Filters value={filters} months={availableMonths(transactions)} onChange={setFilters} />
        <TransactionList transactions={filtered} onDelete={onDelete}
        onEdit={onEdit} emptyMessage={emptyMessage} debtNames={debtNames} />
      </section>
    </div>
  )
}
