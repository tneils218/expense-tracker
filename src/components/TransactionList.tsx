import { PiggyBank, Repeat, SlidersHorizontal } from 'lucide-react'
import { startTransition, useState, type ReactNode } from 'react'
import { adjustmentFor, adjustmentLabel, effectiveAmount, isAdjusted } from '../lib/adjust'
import { isDebtLinked } from '../lib/debt'
import { formatDate, formatDayHeading, formatVND, todayISO } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay, ledgerItemId } from '../lib/ledger'
import { isRecurringDebt, recordedSkip } from '../lib/recurring'
import { colorTransition, focusRing } from '../lib/styles'
import type { GoalContribution, GoalContributionInput } from '../types/goal'
import type { Recurring, SkipAction } from '../types/recurring'
import type { Transaction, TransactionInput } from '../types/transaction'
import { AdjustForm } from './AdjustForm'
import { EditDialog } from './EditDialog'
import { TransactionRow } from './TransactionRow'

interface Props {
  /** Giao dịch hiển thị (đã lọc) */
  transactions: readonly Transaction[]
  /** Lần góp / rút tiết kiệm hiển thị (đã lọc), xen trong danh sách theo ngày */
  contributions?: readonly GoalContribution[]
  /** Toàn bộ giao dịch / lần góp (chưa lọc) — để tính số hiện tại, số dư mục tiêu, kỳ tự ghi gần nhất */
  allTransactions?: readonly Transaction[]
  allContributions?: readonly GoalContribution[]
  /** Khoản định kỳ, để hoãn / bỏ hoãn kỳ tự ghi ngay trong sổ */
  recurring?: readonly Recurring[]
  /** Ghi dòng điều chỉnh giao dịch; trả về thông báo lỗi hoặc null */
  onAdjust: (input: TransactionInput) => Promise<string | null>
  /** Xóa hẳn giao dịch nhập tay; trả về thông báo lỗi hoặc null */
  onDelete: (id: string) => Promise<string | null>
  /** Hoãn / bỏ hoãn kỳ tự ghi của khoản định kỳ (lỗi App tự báo) */
  onSkip?: (rule: Recurring, action: SkipAction) => Promise<void>
  /** Ghi dòng điều chỉnh lần góp / rút; trả về thông báo lỗi hoặc null */
  onAdjustContribution?: (input: GoalContributionInput) => Promise<string | null>
  /** Xóa hẳn lần góp / rút nhập tay; trả về thông báo lỗi hoặc null */
  onDeleteContribution?: (id: string) => Promise<string | null>
  /** id khoản nợ → số còn lại, để lần trả / thu không bị điều chỉnh tăng quá số nợ */
  debtRemaining?: ReadonlyMap<string, number>
  /** id khoản nợ → tên chủ nợ, để hiện "Trả nợ Ngân hàng ACB" */
  debtNames: ReadonlyMap<string, string>
  /** Chữ hiển thị khi danh sách rỗng — App quyết định vì chỉ App biết có đang lọc hay không */
  emptyMessage: string
  /** id mục tiêu → tên, để hiện "Góp vào Cưới vợ" */
  goalNames?: ReadonlyMap<string, string>
}

type Adjusting = { type: 'tx'; id: string } | { type: 'saving'; id: string }

const rowButton = `grid size-8 shrink-0 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`

/** Nút Điều chỉnh của một dòng gốc: mở hộp thoại sửa sai */
function AdjustButton({ name, hint, onClick }: { name: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={name} title={hint} className={rowButton}>
      <SlidersHorizontal size={15} aria-hidden="true" />
    </button>
  )
}

/** Dòng điều chỉnh: không thao tác riêng (thao tác ở dòng gốc) */
function AdjustmentMark() {
  const reason = 'Dòng điều chỉnh: thao tác ở dòng gốc'
  return (
    <span role="img" aria-label={reason} title={reason} className="grid size-8 shrink-0 cursor-help place-items-center text-gray-300">
      <SlidersHorizontal size={15} aria-hidden="true" />
    </span>
  )
}

/** Dòng góp / rút tiết kiệm: màu nhấn (không phải thu / chi), dấu theo ảnh hưởng tới số dư (góp −, rút +). */
function SavingRow({ contribution: c, label, detail, action }: { contribution: GoalContribution; label: string; detail: string; action: ReactNode }) {
  const amount = `${c.amount > 0 ? '−' : '+'}${formatVND(Math.abs(c.amount))}`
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
        {detail && <p className="truncate text-sm text-gray-500">{detail}</p>}
      </div>
      <span className={`shrink-0 font-medium tabular-nums ${c.adjustsId ? 'text-gray-600' : 'text-accent'}`}>{amount}</span>
      {action}
    </div>
  )
}

/** Dòng phụ của dòng gốc đã có dòng điều chỉnh */
function adjustedNote(current: number, recurring: boolean): string {
  return recurring && current === 0 ? 'Đã hoãn kỳ này, đã hoàn lại' : `Đã điều chỉnh còn ${formatVND(current)}`
}

/**
 * Sổ giao dịch: ghi nhận tiền vào / ra, không sửa trực tiếp dòng nào (số liệu tiền phải nhất quán).
 * Mọi dòng gốc có nút Điều chỉnh, mở hộp thoại ngay tại đây:
 * - Nhập tay (giao dịch, lần góp / rút): điều chỉnh một lần (ghi dòng chênh lệch) hoặc xóa hẳn (nhập nhầm).
 * - Tự ghi từ khoản định kỳ: điều chỉnh số tiền một lần; kỳ gần nhất còn hạn thì hoãn / bỏ hoãn được. Không xóa.
 */
export function TransactionList({
  transactions,
  contributions = [],
  allTransactions = transactions,
  allContributions = contributions,
  recurring = [],
  onAdjust,
  onDelete,
  onSkip = async () => {},
  onAdjustContribution = async () => null,
  onDeleteContribution = async () => null,
  debtRemaining = new Map(),
  emptyMessage,
  debtNames,
  goalNames = new Map(),
}: Props) {
  const [adjusting, setAdjusting] = useState<Adjusting | null>(null)
  const groups = groupByDay(transactions, contributions)
  const txById = new Map(allTransactions.map((tx) => [tx.id, tx]))
  const savingById = new Map(allContributions.map((c) => [c.id, c]))
  const goalName = (goalId: string) => goalNames.get(goalId) ?? 'mục tiêu'
  const savingLabel = (c: GoalContribution) => (c.amount > 0 ? `Góp vào ${goalName(c.goalId)}` : `Rút từ ${goalName(c.goalId)}`)
  /** Số dư hiện tại của mục tiêu (không âm) */
  const goalBalance = (goalId: string) =>
    Math.max(0, allContributions.reduce((sum, c) => (c.goalId === goalId ? sum + c.amount : sum), 0))
  /** Thành công thì đóng hộp thoại (cập nhật state sau await → bọc startTransition) */
  const closeOnSuccess = (error: string | null) => {
    if (!error) startTransition(() => setAdjusting(null))
    return error
  }

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-300 bg-surface/60 px-4 py-8 text-center text-gray-500">
        {emptyMessage}
      </p>
    )
  }

  /** Hộp thoại cho một giao dịch gốc */
  const txDialog = (tx: Transaction) => {
    const label = transactionLabel(tx, debtNames)
    const current = effectiveAmount(tx, allTransactions)
    const maxIncrease = isDebtLinked(tx) && tx.debtId !== null ? (debtRemaining.get(tx.debtId) ?? null) : null
    const writeAdjustment = async (correct: number, note?: string) => closeOnSuccess(await onAdjust(adjustmentFor(tx, correct - current, note)))
    const common = {
      subject: `${label}, ngày ${formatDate(tx.date)}`,
      current,
      maxIncrease,
      maxDecrease: null,
      canAdjust: !isAdjusted(tx, allTransactions),
    }

    if (tx.recurringId === undefined) {
      const remove = async () => closeOnSuccess(await onDelete(tx.id))
      return (
        <AdjustForm
          {...common}
          zeroHint="app xóa hẳn giao dịch"
          lockedText="Giao dịch này đã điều chỉnh một lần, không điều chỉnh lại được. Nhập nhầm cả giao dịch thì xóa hẳn (xóa luôn dòng điều chỉnh của nó)."
          onAdjust={(correct, note) => (correct === 0 ? remove() : writeAdjustment(correct, note))}
          onDelete={remove}
        />
      )
    }

    // Lần tự ghi: kỳ gần nhất còn hạn thì hoãn / bỏ hoãn được ngay tại đây
    const rule = recurring.find((r) => r.id === tx.recurringId)
    const remaining = rule && isRecurringDebt(rule) ? (debtRemaining.get(rule.debtId) ?? 0) : null
    const skip = rule ? recordedSkip(rule, allTransactions, remaining, todayISO()) : null
    const own = skip?.tx.id === tx.id ? skip : null
    const runSkip = async (action: SkipAction) => {
      if (rule) await onSkip(rule, action)
      return closeOnSuccess(null)
    }
    const verb = tx.kind === 'income' ? 'nhận' : 'trả'
    const amount = own ? formatVND(own.amount) : ''
    const until = own ? formatDate(own.until) : ''
    const extra =
      own === null
        ? null
        : own.skipped
          ? {
              label: 'Bỏ hoãn kỳ này',
              hint: `Kỳ này đã hoãn (đã hoàn lại ${amount}). Bỏ hoãn thì app ghi lại ${amount}; bỏ hoãn được tới trước ${until}.`,
              run: () => runSkip('restore'),
            }
          : {
              label: 'Hoãn kỳ này',
              hint: `Thực tế chưa ${verb}? Hoãn kỳ này (được tới trước ${until}): app ghi một dòng hoàn lại ${amount}, lịch dời sang tháng sau.`,
              run: () => runSkip('reverse'),
            }
    return (
      <AdjustForm
        {...common}
        zeroHint={own && !own.skipped ? 'hoãn kỳ này' : 'kỳ này coi như không có'}
        lockedText="Lần tự ghi này đã điều chỉnh hoặc đã hoãn, không điều chỉnh số tiền lại được. Lần tự ghi không xóa được."
        onAdjust={(correct, note) => (correct === 0 && own && !own.skipped ? runSkip('reverse') : writeAdjustment(correct, note))}
        extra={extra}
      />
    )
  }

  /** Hộp thoại cho một lần góp / rút gốc */
  const savingDialog = (c: GoalContribution) => {
    const deposit = c.amount > 0
    const sign = deposit ? 1 : -1
    const current = Math.abs(effectiveAmount(c, allContributions))
    const balance = goalBalance(c.goalId)
    const manual = c.recurringId === undefined
    const writeAdjustment = async (correct: number, note?: string) =>
      closeOnSuccess(
        await onAdjustContribution({ goalId: c.goalId, amount: sign * (correct - current), date: c.date, adjustsId: c.id, ...(note ? { note } : {}) }),
      )
    const remove = async () =>
      // Xóa lần góp mà số đó đã rút bớt → số dư mục tiêu âm
      deposit && current > balance
        ? `Không xóa được: số dư mục tiêu chỉ còn ${formatVND(balance)}, ít hơn lần góp này`
        : closeOnSuccess(await onDeleteContribution(c.id))
    return (
      <AdjustForm
        subject={`${savingLabel(c)}, ngày ${formatDate(c.date)}`}
        current={current}
        // Góp: giảm không quá số dư; rút: tăng không quá số dư (số dư mục tiêu không âm)
        maxIncrease={deposit ? null : balance}
        maxDecrease={deposit ? balance : null}
        canAdjust={!isAdjusted(c, allContributions)}
        zeroHint={manual ? 'app xóa hẳn lần này' : 'lần tự góp này coi như không có'}
        lockedText={`Lần ${deposit ? 'góp' : 'rút'} này đã điều chỉnh một lần, không điều chỉnh lại được.${manual ? ' Nhập nhầm thì xóa hẳn.' : ''}`}
        onAdjust={(correct, note) => (correct === 0 && manual ? remove() : writeAdjustment(correct, note))}
        onDelete={manual ? remove : undefined}
      />
    )
  }

  const dialogTx = adjusting?.type === 'tx' ? txById.get(adjusting.id) : undefined
  const dialogSaving = adjusting?.type === 'saving' ? savingById.get(adjusting.id) : undefined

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
                  if (c.adjustsId !== undefined) {
                    const original = savingById.get(c.adjustsId)
                    return (
                      <li key={ledgerItemId(item)}>
                        <SavingRow
                          contribution={c}
                          label={`Điều chỉnh ${original ? savingLabel(original).replace(/^./, (ch) => ch.toLowerCase()) : 'lần góp'}`}
                          detail={c.note ?? (original ? `Sửa lại lần ${original.amount > 0 ? 'góp' : 'rút'} ${formatVND(Math.abs(original.amount))}` : '')}
                          action={<AdjustmentMark />}
                        />
                      </li>
                    )
                  }
                  const label = savingLabel(c)
                  const amountText = `${c.amount > 0 ? '−' : '+'}${formatVND(Math.abs(c.amount))}`
                  const adjusted = isAdjusted(c, allContributions)
                  return (
                    <li key={ledgerItemId(item)}>
                      <SavingRow
                        contribution={c}
                        label={label}
                        detail={[c.note ?? 'Tiết kiệm, không tính là chi tiêu', adjusted ? adjustedNote(Math.abs(effectiveAmount(c, allContributions)), false) : '']
                          .filter(Boolean)
                          .join('. ')}
                        action={
                          <AdjustButton
                            name={`Điều chỉnh ${label} ${amountText} ngày ${c.date}`}
                            hint={adjusted ? 'Đã điều chỉnh một lần' : 'Điều chỉnh'}
                            onClick={() => setAdjusting({ type: 'saving', id: c.id })}
                          />
                        }
                      />
                    </li>
                  )
                }
                const tx = item.tx
                // Dòng điều chỉnh (adjustsId): điều chỉnh / hoãn / bỏ hoãn, kèm nhãn của giao dịch gốc
                if (tx.adjustsId !== undefined) {
                  const original = txById.get(tx.adjustsId)
                  return (
                    <li key={ledgerItemId(item)}>
                      <TransactionRow
                        tx={tx}
                        label={`${adjustmentLabel(tx, original)} ${transactionLabel(tx, debtNames)}`}
                        detail={tx.note ?? (original ? `Sửa lại giao dịch ${formatVND(original.amount)}` : undefined)}
                        action={<AdjustmentMark />}
                      />
                    </li>
                  )
                }
                const label = transactionLabel(tx, debtNames)
                const amountText = `${tx.kind === 'expense' ? '−' : '+'}${formatVND(tx.amount)}`
                const adjusted = isAdjusted(tx, allTransactions)
                  ? adjustedNote(effectiveAmount(tx, allTransactions), tx.recurringId !== undefined)
                  : undefined
                return (
                  <li key={ledgerItemId(item)}>
                    <TransactionRow
                      tx={tx}
                      label={label}
                      detail={[tx.note, adjusted].filter(Boolean).join('. ') || undefined}
                      action={
                        <AdjustButton
                          name={`Điều chỉnh ${label} ${amountText} ngày ${tx.date}`}
                          hint={tx.recurringId ? 'Điều chỉnh / hoãn kỳ tự ghi' : 'Điều chỉnh hoặc xóa'}
                          onClick={() => setAdjusting({ type: 'tx', id: tx.id })}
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

      {(dialogTx || dialogSaving) && (
        <EditDialog title="Điều chỉnh giao dịch" onClose={() => setAdjusting(null)}>
          {dialogTx ? txDialog(dialogTx) : dialogSaving ? savingDialog(dialogSaving) : null}
        </EditDialog>
      )}
    </div>
  )
}
