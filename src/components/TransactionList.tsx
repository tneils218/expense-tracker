import { Lock, Pencil, PiggyBank, Repeat, Trash2 } from 'lucide-react'
import { deleteLockReason } from '../lib/locks'
import { startTransition, useOptimistic, useState } from 'react'
import { formatDayHeading, formatVND } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay, ledgerItemId } from '../lib/ledger'
import { colorTransition, focusRing } from '../lib/styles'
import type { GoalContribution } from '../types/goal'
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
  /** Lần góp / rút tiết kiệm, hiện xen trong danh sách theo ngày */
  contributions?: readonly GoalContribution[]
  /** id mục tiêu → tên, để hiện "Góp vào Cưới vợ" */
  goalNames?: ReadonlyMap<string, string>
  onDeleteContribution?: (id: string) => Promise<void>
}

const rowButton = `grid size-8 place-items-center rounded-full text-gray-400 ${colorTransition} ${focusRing}`
const AUTO_SAVING_LOCK = 'Do khoản định kỳ tạo. Xóa khoản định kỳ sẽ xóa luôn các lần góp này.'

/** Ô khóa: không phải nút (không có thao tác); lý do đọc được bằng chuột (title) và trình đọc màn hình. */
function LockMark({ reason }: { reason: string }) {
  return (
    <span role="img" aria-label={`Không xóa được: ${reason}`} title={reason} className="grid size-8 cursor-help place-items-center text-gray-300">
      <Lock size={15} aria-hidden="true" />
    </span>
  )
}

/** Dòng góp / rút tiết kiệm: màu nhấn (không phải thu / chi), dấu theo ảnh hưởng tới số dư (góp −, rút +). */
function SavingRow({ contribution: c, goalName, onDelete }: { contribution: GoalContribution; goalName: string; onDelete: () => Promise<void> }) {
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
      <div className="flex shrink-0">
        {/* Sửa lần góp ở trang Tiết kiệm; giữ chỗ để số tiền thẳng cột với các dòng khác */}
        <span aria-hidden="true" className="hidden size-8 sm:block" />
        {c.recurringId ? (
          <LockMark reason={AUTO_SAVING_LOCK} />
        ) : (
          <form action={onDelete}>
            <button
              type="submit"
              aria-label={`Xóa ${label} ${amount} ngày ${c.date}`}
              className={`${rowButton} hover:bg-expense/10 hover:text-expense`}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export function TransactionList({
  transactions,
  onDelete,
  onEdit,
  emptyMessage,
  debtNames,
  contributions = [],
  goalNames = new Map(),
  onDeleteContribution = async () => {},
}: Props) {
  // useOptimistic: dòng biến mất ngay khi bấm Xóa, trong lúc xóa (async) chạy.
  // Nếu state thật không đổi, khi transition kết thúc danh sách tự quay về như cũ.
  const [removed, markRemoved] = useOptimistic<ReadonlySet<string>, string>(new Set(), (state, id) => new Set([...state, id]))
  const [editing, setEditing] = useState<Transaction | null>(null)
  const groups = groupByDay(
    transactions.filter((tx) => !removed.has(tx.id)),
    contributions.filter((c) => !removed.has(c.id)),
  )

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
                      <SavingRow
                        contribution={c}
                        goalName={goalNames.get(c.goalId) ?? 'mục tiêu'}
                        onDelete={async () => {
                          markRemoved(c.id)
                          await onDeleteContribution(c.id)
                        }}
                      />
                    </li>
                  )
                }
                const tx = item.tx
                const label = transactionLabel(tx, debtNames)
                const lock = deleteLockReason(tx)
                return (
                  <li key={ledgerItemId(item)}>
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
                            <LockMark reason={lock} />
                          ) : (
                            /* <form action> tự chạy trong transition → được phép gọi optimistic update */
                            <form
                              action={async () => {
                                markRemoved(tx.id)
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
