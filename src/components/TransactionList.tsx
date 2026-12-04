import { Pencil, PiggyBank, Repeat } from 'lucide-react'
import { startTransition, useState, type ReactNode } from 'react'
import type { EntryPatch } from '../lib/api'
import { isDebtLinked } from '../lib/debt'
import { formatDayHeading, formatVND } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay, ledgerItemId } from '../lib/ledger'
import { colorTransition, focusRing } from '../lib/styles'
import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'
import { EditDialog } from './EditDialog'
import { EntryEditForm } from './EntryEditForm'
import { TransactionRow } from './TransactionRow'

interface Props {
  /** Giao dịch hiển thị (đã lọc) */
  transactions: readonly Transaction[]
  /** Lần góp / rút tiết kiệm hiển thị (đã lọc), xen trong danh sách theo ngày */
  contributions?: readonly GoalContribution[]
  /** Toàn bộ lần góp (chưa lọc) — để tính số dư mục tiêu khi sửa / xóa */
  allContributions?: readonly GoalContribution[]
  /** Sửa số tiền / ngày / ghi chú của giao dịch; trả về thông báo lỗi hoặc null */
  onUpdate: (id: string, patch: EntryPatch) => Promise<string | null>
  /** Xóa giao dịch (lần tự ghi: = hoãn kỳ đó); trả về thông báo lỗi hoặc null */
  onDelete: (id: string) => Promise<string | null>
  /** Sửa lần góp / rút (`patch.amount` có dấu); trả về thông báo lỗi hoặc null */
  onUpdateContribution?: (id: string, patch: EntryPatch) => Promise<string | null>
  /** Xóa lần góp / rút; trả về thông báo lỗi hoặc null */
  onDeleteContribution?: (id: string) => Promise<string | null>
  /** id khoản nợ → số còn lại, để lần trả / thu không bị sửa tăng quá số nợ */
  debtRemaining?: ReadonlyMap<string, number>
  /** id khoản nợ → tên chủ nợ, để hiện "Trả nợ Ngân hàng ACB" */
  debtNames: ReadonlyMap<string, string>
  /** Chữ hiển thị khi danh sách rỗng — App quyết định vì chỉ App biết có đang lọc hay không */
  emptyMessage: string
  /** id mục tiêu → tên, để hiện "Góp vào Cưới vợ" */
  goalNames?: ReadonlyMap<string, string>
}

type Editing = { type: 'tx'; tx: Transaction } | { type: 'saving'; contribution: GoalContribution }

const rowButton = `grid size-8 shrink-0 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`

function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={name} title="Sửa hoặc xóa" className={rowButton}>
      <Pencil size={15} aria-hidden="true" />
    </button>
  )
}

/** Dòng góp / rút tiết kiệm: màu nhấn (không phải thu / chi), dấu theo ảnh hưởng tới số dư (góp −, rút +). */
function SavingRow({ contribution: c, label, action }: { contribution: GoalContribution; label: string; action: ReactNode }) {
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
      <span className="shrink-0 font-medium tabular-nums text-accent">
        {c.amount > 0 ? '−' : '+'}
        {formatVND(Math.abs(c.amount))}
      </span>
      {action}
    </div>
  )
}

/** Lần tự ghi của khoản định kỳ: xóa = hoãn kỳ đó (app không ghi lại kỳ này) */
const RECURRING_DELETE = 'Xóa (hoãn kỳ này)'
const RECURRING_DELETE_HINT = 'Đây là lần app tự ghi từ khoản định kỳ. Xóa = hoãn kỳ này: app không ghi lại kỳ này, lịch dời sang tháng sau.'

/**
 * Sổ giao dịch: thu, chi, trả / thu nợ, góp / rút tiết kiệm theo ngày.
 * Mỗi dòng có nút Sửa: sửa số tiền / ngày / ghi chú hoặc xóa ngay trên chính dòng đó.
 */
export function TransactionList({
  transactions,
  contributions = [],
  allContributions = contributions,
  onUpdate,
  onDelete,
  onUpdateContribution = async () => null,
  onDeleteContribution = async () => null,
  debtRemaining = new Map(),
  emptyMessage,
  debtNames,
  goalNames = new Map(),
}: Props) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const groups = groupByDay(transactions, contributions)
  const goalName = (goalId: string) => goalNames.get(goalId) ?? 'mục tiêu'
  const savingLabel = (c: GoalContribution) => (c.amount > 0 ? `Góp vào ${goalName(c.goalId)}` : `Rút từ ${goalName(c.goalId)}`)
  /** Số dư hiện tại của mục tiêu (không âm) */
  const goalBalance = (goalId: string) =>
    Math.max(0, allContributions.reduce((sum, c) => (c.goalId === goalId ? sum + c.amount : sum), 0))
  /** Thành công thì đóng hộp thoại (cập nhật state sau await → bọc startTransition) */
  const closeOnSuccess = (error: string | null) => {
    if (!error) startTransition(() => setEditing(null))
    return error
  }

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-300 bg-surface/60 px-4 py-8 text-center text-gray-500">
        {emptyMessage}
      </p>
    )
  }

  const txForm = (tx: Transaction) => {
    const recurring = tx.recurringId !== undefined
    return (
      <EntryEditForm
        subject={transactionLabel(tx, debtNames)}
        amount={tx.amount}
        date={tx.date}
        note={tx.note}
        lockDate={recurring}
        // Lần trả / thu nợ không tăng quá số nợ còn lại
        limits={{ maxIncrease: isDebtLinked(tx) && tx.debtId !== null ? (debtRemaining.get(tx.debtId) ?? null) : null }}
        deleteLabel={recurring ? RECURRING_DELETE : 'Xóa giao dịch'}
        deleteHint={recurring ? RECURRING_DELETE_HINT : undefined}
        onSave={async (edit) => closeOnSuccess(await onUpdate(tx.id, edit))}
        onDelete={async () => closeOnSuccess(await onDelete(tx.id))}
      />
    )
  }

  const savingForm = (c: GoalContribution) => {
    const deposit = c.amount > 0
    const current = Math.abs(c.amount)
    const balance = goalBalance(c.goalId)
    const recurring = c.recurringId !== undefined
    return (
      <EntryEditForm
        subject={savingLabel(c)}
        amount={current}
        date={c.date}
        note={c.note}
        lockDate={recurring}
        // Số dư mục tiêu không âm: góp không giảm quá số dư, rút không tăng quá số dư
        limits={deposit ? { maxDecrease: balance } : { maxIncrease: balance }}
        deleteLabel={recurring ? RECURRING_DELETE : 'Xóa giao dịch'}
        deleteHint={recurring ? RECURRING_DELETE_HINT : undefined}
        onSave={async (edit) => closeOnSuccess(await onUpdateContribution(c.id, { ...edit, amount: deposit ? edit.amount : -edit.amount }))}
        onDelete={async () =>
          deposit && current > balance
            ? `Không xóa được: số dư mục tiêu chỉ còn ${formatVND(balance)}, ít hơn lần góp này`
            : closeOnSuccess(await onDeleteContribution(c.id))
        }
      />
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
                  const label = savingLabel(c)
                  return (
                    <li key={ledgerItemId(item)}>
                      <SavingRow
                        contribution={c}
                        label={label}
                        action={
                          <EditButton
                            name={`Sửa ${label} ${c.amount > 0 ? '−' : '+'}${formatVND(Math.abs(c.amount))} ngày ${c.date}`}
                            onClick={() => setEditing({ type: 'saving', contribution: c })}
                          />
                        }
                      />
                    </li>
                  )
                }
                const tx = item.tx
                const label = transactionLabel(tx, debtNames)
                return (
                  <li key={ledgerItemId(item)}>
                    <TransactionRow
                      tx={tx}
                      label={label}
                      detail={tx.note}
                      action={
                        <EditButton
                          name={`Sửa ${label} ${tx.kind === 'expense' ? '−' : '+'}${formatVND(tx.amount)} ngày ${tx.date}`}
                          onClick={() => setEditing({ type: 'tx', tx })}
                        />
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
        <EditDialog title={editing.type === 'tx' ? 'Sửa giao dịch' : 'Sửa lần góp / rút'} onClose={() => setEditing(null)}>
          {editing.type === 'tx' ? txForm(editing.tx) : savingForm(editing.contribution)}
        </EditDialog>
      )}
    </div>
  )
}
