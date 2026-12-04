import { CalendarClock } from 'lucide-react'
import { Filters } from '../components/Filters'
import { SummaryCards } from '../components/SummaryCards'
import { TransactionForm } from '../components/TransactionForm'
import { TransactionList } from '../components/TransactionList'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { availableMonths, filterContributions, filterTransactions } from '../lib/filter'
import { monthLabel } from '../lib/dashboard'
import { toMonthKey, todayISO } from '../lib/format'
import { upcomingThisMonth } from '../lib/recurring'
import { summarize } from '../lib/summary'
import type { GoalContribution, GoalContributionInput } from '../types/goal'
import type { Recurring, SkipAction } from '../types/recurring'
import type { Transaction, TransactionInput } from '../types/transaction'

interface Props {
  transactions: readonly Transaction[]
  recurring: readonly Recurring[]
  debtNames: ReadonlyMap<string, string>
  /** id khoản nợ → số còn lại, để điều chỉnh lần trả / thu không vượt số nợ */
  debtRemaining: ReadonlyMap<string, number>
  onAdd: (input: TransactionInput) => Promise<string | null>
  /** Xóa giao dịch nhập tay; trả về thông báo lỗi hoặc null */
  onDelete: (id: string) => Promise<string | null>
  /** Lần góp / rút tiết kiệm: hiện trong danh sách, trừ vào số dư (không tính là chi) */
  contributions: readonly GoalContribution[]
  goalNames: ReadonlyMap<string, string>
  /** Hoãn / bỏ hoãn kỳ tự ghi ngay trong sổ */
  onSkip: (rule: Recurring, action: SkipAction) => Promise<void>
  /** Ghi dòng điều chỉnh lần góp / rút; trả về thông báo lỗi hoặc null */
  onAdjustContribution: (input: GoalContributionInput) => Promise<string | null>
  /** Xóa lần góp / rút nhập tay; trả về thông báo lỗi hoặc null */
  onDeleteContribution: (id: string) => Promise<string | null>
}

export function ExpensesPage({
  transactions,
  recurring,
  debtNames,
  onAdd,
  onDelete,
  debtRemaining,
  contributions,
  goalNames,
  onSkip,
  onAdjustContribution,
  onDeleteContribution,
}: Props) {
  // Bộ lọc chỉ thuộc trang này → hook đặt ở đây, không cần đưa lên App.
  const [filters, setFilters] = useUrlFilters()
  const filtered = filterTransactions(transactions, filters)
  const filteredContributions = filterContributions(contributions, filters)
  const scope = filters.month ? `Số liệu ${monthLabel(filters.month).toLowerCase()}` : 'Số liệu mọi thời gian'
  const today = todayISO()
  // Khoản định kỳ chỉ thành giao dịch vào đúng ngày → nói rõ phần chưa được tính, tránh tưởng số dư bị sai
  const upcoming = !filters.month || filters.month === toMonthKey(today) ? upcomingThisMonth(recurring, today) : []
  const emptyMessage =
    transactions.length === 0 && contributions.length === 0
      ? 'Chưa có giao dịch nào. Thêm khoản thu hoặc chi đầu tiên bằng form ở trên.'
      : 'Không có giao dịch khớp bộ lọc. Đổi tháng, danh mục hoặc xóa bộ lọc.'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Chi tiêu · Quản lý chi tiêu</title>
      <div>
        <h1 className="text-2xl font-bold">Chi tiêu</h1>
        <p className="text-gray-600">{scope}</p>
      </div>
      <SummaryCards summary={summarize(filtered, filteredContributions)} />
      {upcoming.length > 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600">
          <CalendarClock size={18} aria-hidden="true" className="shrink-0 text-gray-400" />
          Chưa tính {upcoming.length} khoản định kỳ sắp đến hạn trong tháng này. Giao dịch sẽ tự được tạo vào đúng ngày.
        </p>
      )}
      <TransactionForm onSubmit={onAdd} />
      <section aria-labelledby="tx-heading" className="space-y-3">
        <h2 id="tx-heading" className="text-lg font-semibold">
          Giao dịch
        </h2>
        <Filters value={filters} months={availableMonths(transactions, contributions)} onChange={setFilters} />
        <TransactionList
          transactions={filtered}
          contributions={filteredContributions}
          goalNames={goalNames}
          allTransactions={transactions}
          allContributions={contributions}
          recurring={recurring}
          onAdjust={onAdd}
          onDelete={onDelete}
          onSkip={onSkip}
          onAdjustContribution={onAdjustContribution}
          onDeleteContribution={onDeleteContribution}
          debtRemaining={debtRemaining}
          emptyMessage={emptyMessage}
          debtNames={debtNames}
        />
      </section>
    </div>
  )
}
