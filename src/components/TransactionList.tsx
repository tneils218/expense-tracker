import { Lock, Pencil, Trash2 } from 'lucide-react'
import { deleteLockReason } from '../lib/locks'
import { startTransition, useOptimistic, useState } from 'react'
import { formatDayHeading, formatVND } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay } from '../lib/ledger'
import { colorTransition, focusRing } from '../lib/styles'
import type { Transaction, TransactionInput } from '../types/transaction'
import { EditDialog } from './EditDialog'
import { TransactionForm } from './TransactionForm'
import { TransactionRow } from './TransactionRow'

interface Props {
  transactions: readonly Transaction[]
  onDelete: (id: string) => Promise<void>
  /** Lưu bản sửa; trả về thông báo lỗi hoặc null */
  onEdit: (id: string, input: TransactionInput) => Promise<string | null>
  /** id khoản nợ → tên chủ nợ, để hiện "Trả nợ Ngân hàng ACB" */
  debtNames: ReadonlyMap<string, string>
  /** Chữ hiển thị khi danh sách rỗng — App quyết định vì chỉ App biết có đang lọc hay không */
  emptyMessage: string
}

// useOptimistic: dòng biến mất ngay khi bấm Xóa, trong lúc onDelete (async) chạy.
// Nếu state thật không đổi, khi transition kết thúc danh sách tự quay về `transactions`.
const rowButton = `grid size-8 place-items-center rounded-full text-gray-400 ${colorTransition} ${focusRing}`

export function TransactionList({ transactions, onDelete, onEdit, emptyMessage, debtNames }: Props) {
  const [optimistic, removeOptimistic] = useOptimistic(transactions, (state, id: string) =>
    state.filter((tx) => tx.id !== id),
  )
  const [editing, setEditing] = useState<Transaction | null>(null)

  if (optimistic.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-300 bg-surface/60 px-4 py-8 text-center text-gray-500">
        {emptyMessage}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {groupByDay(optimistic).map((group) => {
        const headingId = `day-${group.date}`
        return (
          <section key={group.date} aria-labelledby={headingId} className="rounded-xl border border-gray-200 bg-surface">
            {/* Tiêu đề ngày + tổng thu − chi của ngày */}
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
              {group.items.map((tx) => {
                const label = transactionLabel(tx, debtNames)
                const lock = deleteLockReason(tx)
                return (
                  <li key={tx.id}>
                    <TransactionRow
                      tx={tx}
                      label={label}
                      detail={tx.note}
                      action={
                        <div className="flex shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditing(tx)}
                            aria-label={`Sửa ${label} ${tx.kind === 'expense' ? '−' : '+'}${formatVND(tx.amount)} ngày ${tx.date}`}
                            className={`${rowButton} hover:bg-gray-100 hover:text-gray-900`}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          {lock ? (
                            // Không phải nút: không có thao tác. Lý do đọc được bằng chuột (title) và trình đọc màn hình.
                            <span role="img" aria-label={`Không xóa được: ${lock}`} title={lock} className="grid size-8 cursor-help place-items-center text-gray-300">
                              <Lock size={15} aria-hidden="true" />
                            </span>
                          ) : (
                          /* <form action> tự chạy trong transition → được phép gọi optimistic update */
                          <form
                            action={async () => {
                              removeOptimistic(tx.id)
                              await onDelete(tx.id)
                            }}
                          >
                            <button
                              type="submit"
                              aria-label={`Xóa ${label} ${tx.kind === 'expense' ? '−' : '+'}${formatVND(tx.amount)} ngày ${tx.date}`}
                              className={`${rowButton} hover:bg-expense/10 hover:text-expense`}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </form>
                          )}
                        </div>
                      }
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {editing && (
        <EditDialog title="Sửa giao dịch" onClose={() => setEditing(null)}>
          <TransactionForm
            initial={editing}
            onSubmit={async (input) => {
              const error = await onEdit(editing.id, input)
              // Cập nhật state sau await → bọc startTransition (vẫn trong action của form)
              if (!error) startTransition(() => setEditing(null))
              return error
            }}
          />
        </EditDialog>
      )}
    </div>
  )
}
