import { CalendarClock } from 'lucide-react'
import { Link } from '../components/Link'
import { SummaryCards } from '../components/SummaryCards'
import { TransactionForm } from '../components/TransactionForm'
import { TransactionList } from '../components/TransactionList'
import { todayISO } from '../lib/format'
import { recentEntries } from '../lib/ledger'
import { upcomingThisMonth } from '../lib/recurring'
import { ROUTES } from '../lib/routes'
import { focusRing } from '../lib/styles'
import { summarize } from '../lib/summary'
import type { EntryPatch } from '../lib/api'
import type { GoalContribution } from '../types/goal'
import type { Recurring } from '../types/recurring'
import type { Transaction, TransactionInput } from '../types/transaction'

interface Props {
  transactions: readonly Transaction[]
  recurring: readonly Recurring[]
  debtNames: ReadonlyMap<string, string>
  /** id khoản nợ → số còn lại, để sửa lần trả / thu không vượt số nợ */
  debtRemaining: ReadonlyMap<string, number>
  onAdd: (input: TransactionInput) => Promise<string | null>
  /** Sửa số tiền / ngày / ghi chú của giao dịch; trả về thông báo lỗi hoặc null */
  onUpdate: (id: string, patch: EntryPatch) => Promise<string | null>
  /** Xóa giao dịch (lần tự ghi = hoãn kỳ đó); trả về thông báo lỗi hoặc null */
  onDelete: (id: string) => Promise<string | null>
  /** Lần góp / rút tiết kiệm: hiện trong danh sách, trừ vào số dư (không tính là chi) */
  contributions: readonly GoalContribution[]
  goalNames: ReadonlyMap<string, string>
  /** Sửa lần góp / rút (`patch.amount` có dấu); trả về thông báo lỗi hoặc null */
  onUpdateContribution: (id: string, patch: EntryPatch) => Promise<string | null>
  /** Xóa lần góp / rút; trả về thông báo lỗi hoặc null */
  onDeleteContribution: (id: string) => Promise<string | null>
}

/** Số dòng mới nhất hiện ở trang Chi tiêu */
const RECENT_LIMIT = 10

export function ExpensesPage({
  transactions,
  recurring,
  debtNames,
  onAdd,
  onDelete,
  debtRemaining,
  contributions,
  goalNames,
  onUpdate,
  onUpdateContribution,
  onDeleteContribution,
}: Props) {
  const today = todayISO()
  // Khoản định kỳ chỉ thành giao dịch vào đúng ngày → nói rõ phần chưa được tính, tránh tưởng số dư bị sai
  const upcoming = upcomingThisMonth(recurring, today)
  // Trang này chỉ hiện vài dòng mới nhất; đầy đủ + bộ lọc ở trang Lịch sử
  const recent = recentEntries(transactions, contributions, RECENT_LIMIT)
  const total = transactions.length + contributions.length

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Chi tiêu · Quản lý chi tiêu</title>
      <div>
        <h1 className="text-2xl font-bold">Chi tiêu</h1>
        <p className="text-gray-600">Số liệu mọi thời gian</p>
      </div>
      <SummaryCards summary={summarize(transactions, contributions)} />
      {upcoming.length > 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600">
          <CalendarClock size={18} aria-hidden="true" className="shrink-0 text-gray-400" />
          Chưa tính {upcoming.length} khoản định kỳ sắp đến hạn trong tháng này. Giao dịch sẽ tự được tạo vào đúng ngày.
        </p>
      )}
      <TransactionForm onSubmit={onAdd} />
      <section aria-labelledby="tx-heading" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="tx-heading" className="text-lg font-semibold">
            Giao dịch gần đây
          </h2>
          {total > 0 && (
            <Link href={ROUTES.history} className={`rounded text-sm font-medium text-accent underline-offset-2 hover:underline ${focusRing}`}>
              Xem toàn bộ lịch sử ({total})
            </Link>
          )}
        </div>
        <TransactionList
          transactions={recent.transactions}
          contributions={recent.contributions}
          goalNames={goalNames}
          allContributions={contributions}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onUpdateContribution={onUpdateContribution}
          onDeleteContribution={onDeleteContribution}
          debtRemaining={debtRemaining}
          emptyMessage="Chưa có giao dịch nào. Thêm khoản thu hoặc chi đầu tiên bằng form ở trên."
          debtNames={debtNames}
        />
      </section>
    </div>
  )
}
