import { PiggyBank, Repeat } from 'lucide-react'
import { adjustmentLabel, effectiveAmount } from '../lib/adjust'
import { formatDayHeading, formatVND } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay, ledgerItemId } from '../lib/ledger'
import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'
import { TransactionRow } from './TransactionRow'

interface Props {
  transactions: readonly Transaction[]
  /** id khoản nợ → tên chủ nợ, để hiện "Trả nợ Ngân hàng ACB" */
  debtNames: ReadonlyMap<string, string>
  /** Chữ hiển thị khi danh sách rỗng — App quyết định vì chỉ App biết có đang lọc hay không */
  emptyMessage: string
  /** Lần góp / rút tiết kiệm, hiện xen trong danh sách theo ngày */
  contributions?: readonly GoalContribution[]
  /** id mục tiêu → tên, để hiện "Góp vào Cưới vợ" */
  goalNames?: ReadonlyMap<string, string>
}

/** Dòng góp / rút tiết kiệm: màu nhấn (không phải thu / chi), dấu theo ảnh hưởng tới số dư (góp −, rút +). */
function SavingRow({ contribution: c, goalName }: { contribution: GoalContribution; goalName: string }) {
  const deposit = c.amount > 0
  const label = deposit ? `Góp vào ${goalName}` : `Rút từ ${goalName}`
  const amount = `${deposit ? '−' : '+'}${formatVND(Math.abs(c.amount))}`
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">
        <PiggyBank size={18} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-medium">
          <span className="line-clamp-2 sm:truncate">{label}</span>
          {c.recurringId && (
            <span title="Tự góp từ khoản định kỳ" className="shrink-0 text-gray-400">
              <Repeat size={14} aria-hidden="true" />
              <span className="sr-only">(định kỳ)</span>
            </span>
          )}
        </p>
        <p className="truncate text-sm text-gray-500">{c.note ?? 'Tiết kiệm, không tính là chi tiêu'}</p>
      </div>
      <span className="shrink-0 font-medium tabular-nums text-accent">{amount}</span>
    </div>
  )
}

/**
 * Sổ giao dịch: chỉ ghi nhận tiền vào / ra (thu, chi, trả / thu nợ, góp / rút tiết kiệm), không có thao tác
 * sửa / xóa / điều chỉnh trên từng dòng — số liệu tiền phải nhất quán.
 */
export function TransactionList({ transactions, emptyMessage, debtNames, contributions = [], goalNames = new Map() }: Props) {
  const groups = groupByDay(transactions, contributions)
  const byId = new Map(transactions.map((tx) => [tx.id, tx]))

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-300 bg-surface/60 px-4 py-8 text-center text-gray-500">
        {emptyMessage}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const headingId = `day-${group.date}`
        return (
          <section key={group.date} aria-labelledby={headingId} className="rounded-xl border border-gray-200 bg-surface">
            {/* Tiêu đề ngày + tổng thu − chi − để dành của ngày */}
            <header className="flex items-baseline justify-between gap-3 border-b border-gray-100 px-4 py-2.5">
              <h3 id={headingId} className="text-sm font-semibold text-gray-700">
                {formatDayHeading(group.date)}
              </h3>
              <span className="text-sm tabular-nums text-gray-500">
                {group.net >= 0 ? '+' : '−'}
                {formatVND(Math.abs(group.net))}
              </span>
            </header>
            <ul className="divide-y divide-gray-100 px-4">
              {group.items.map((item) => {
                if (item.type === 'saving') {
                  const c = item.contribution
                  return (
                    <li key={ledgerItemId(item)}>
                      <SavingRow contribution={c} goalName={goalNames.get(c.goalId) ?? 'mục tiêu'} />
                    </li>
                  )
                }
                const tx = item.tx
                // Dòng điều chỉnh (adjustsId): hoãn / bỏ hoãn kỳ đã tự ghi, kèm nhãn của giao dịch gốc
                if (tx.adjustsId !== undefined) {
                  const original = byId.get(tx.adjustsId)
                  const label = `${adjustmentLabel(tx, original)} ${transactionLabel(tx, debtNames)}`
                  return (
                    <li key={ledgerItemId(item)}>
                      <TransactionRow
                        tx={tx}
                        label={label}
                        detail={tx.note ?? (original ? `Sửa lại giao dịch ${formatVND(original.amount)}` : undefined)}
                      />
                    </li>
                  )
                }
                const label = transactionLabel(tx, debtNames)
                const current = effectiveAmount(tx, transactions)
                const adjusted =
                  current === tx.amount ? undefined : tx.recurringId && current === 0 ? 'Đã hoãn kỳ này, đã hoàn lại' : `Đã điều chỉnh còn ${formatVND(current)}`
                return (
                  <li key={ledgerItemId(item)}>
                    <TransactionRow
                      tx={tx}
                      label={label}
                      detail={[tx.note, adjusted].filter(Boolean).join('. ') || undefined}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

    </div>
  )
}
