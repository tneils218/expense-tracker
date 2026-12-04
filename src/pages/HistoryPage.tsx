import type { ComponentProps } from 'react'
import { Filters } from '../components/Filters'
import { SummaryCards } from '../components/SummaryCards'
import { TransactionList } from '../components/TransactionList'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { monthLabel } from '../lib/dashboard'
import { availableMonths, filterContributions, filterTransactions } from '../lib/filter'
import { summarize } from '../lib/summary'

/** Như TransactionList, nhưng trang tự lọc và tự chọn chữ khi rỗng */
type Props = Omit<ComponentProps<typeof TransactionList>, 'emptyMessage' | 'transactions' | 'contributions'> & {
  transactions: ComponentProps<typeof TransactionList>['transactions']
  contributions: NonNullable<ComponentProps<typeof TransactionList>['contributions']>
}

/** Lịch sử giao dịch đầy đủ: lọc theo tháng / danh mục, tổng kết theo bộ lọc, sửa / xóa từng dòng. */
export function HistoryPage({ transactions, contributions, ...listProps }: Props) {
  // Bộ lọc nằm trong URL → reload, chia sẻ link, nút Back đều giữ
  const [filters, setFilters] = useUrlFilters()
  const filtered = filterTransactions(transactions, filters)
  const filteredContributions = filterContributions(contributions, filters)
  const scope = filters.month ? `Số liệu ${monthLabel(filters.month).toLowerCase()}` : 'Số liệu mọi thời gian'
  const emptyMessage =
    transactions.length === 0 && contributions.length === 0
      ? 'Chưa có giao dịch nào. Thêm khoản thu hoặc chi ở trang Chi tiêu.'
      : 'Không có giao dịch khớp bộ lọc. Đổi tháng, danh mục hoặc xóa bộ lọc.'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Lịch sử giao dịch · Quản lý chi tiêu</title>
      <div>
        <h1 className="text-2xl font-bold">Lịch sử giao dịch</h1>
        <p className="text-gray-600">{scope}</p>
      </div>
      <Filters value={filters} months={availableMonths(transactions, contributions)} onChange={setFilters} />
      <SummaryCards summary={summarize(filtered, filteredContributions)} />
      <section aria-labelledby="history-heading" className="space-y-3">
        <h2 id="history-heading" className="text-lg font-semibold">
          {filtered.length + filteredContributions.length} giao dịch
        </h2>
        <TransactionList
          {...listProps}
          transactions={filtered}
          contributions={filteredContributions}
          allContributions={contributions}
          emptyMessage={emptyMessage}
        />
      </section>
    </div>
  )
}
