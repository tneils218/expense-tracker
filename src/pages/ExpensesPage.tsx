import { Filters } from '../components/Filters'
import { SummaryCards } from '../components/SummaryCards'
import { TransactionForm } from '../components/TransactionForm'
import { TransactionList } from '../components/TransactionList'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { availableMonths, filterTransactions } from '../lib/filter'
import { monthLabel } from '../lib/dashboard'
import { summarize } from '../lib/summary'
import type { Transaction, TransactionInput } from '../types/transaction'

interface Props {
  transactions: readonly Transaction[]
  debtNames: ReadonlyMap<string, string>
  onAdd: (input: TransactionInput) => Promise<string | null>
  onDelete: (id: string) => Promise<void>
  onEdit: (id: string, input: TransactionInput) => Promise<string | null>
}

export function ExpensesPage({ transactions, debtNames, onAdd, onDelete, onEdit }: Props) {
  // Bộ lọc chỉ thuộc trang này → hook đặt ở đây, không cần đưa lên App.
  const [filters, setFilters] = useUrlFilters()
  const filtered = filterTransactions(transactions, filters)
  const scope = filters.month ? `Số liệu ${monthLabel(filters.month).toLowerCase()}` : 'Số liệu mọi thời gian'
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
