import { PiggyBank, Repeat, SlidersHorizontal } from 'lucide-react'
import { startTransition, useState } from 'react'
import { adjustmentLabel, effectiveAmount, isAdjusted } from '../lib/adjust'
import { isDebtLinked } from '../lib/debt'
import { formatDayHeading, formatVND } from '../lib/format'
import { transactionLabel } from '../lib/labels'
import { groupByDay, ledgerItemId } from '../lib/ledger'
import { ROUTES } from '../lib/routes'
import { colorTransition, focusRing } from '../lib/styles'
import type { GoalContribution } from '../types/goal'
import type { Transaction, TransactionInput } from '../types/transaction'
import { AdjustForm } from './AdjustForm'
import { EditDialog } from './EditDialog'
import { Link } from './Link'
import { TransactionRow } from './TransactionRow'

interface Props {
  transactions: readonly Transaction[]
  /**
   * Ghi dòng điều chỉnh cho giao dịch nhập tay (giao dịch không sửa / xóa được); trả về thông báo lỗi hoặc null.
   * Dòng điều chỉnh là một giao dịch mới → App lưu như mọi giao dịch khác.
   */
  onAdjust: (input: TransactionInput) => Promise<string | null>
  /** Xóa hẳn giao dịch nhập tay (nhập nhầm cả giao dịch); trả về thông báo lỗi hoặc null */
  onDelete: (id: string) => Promise<string | null>
  /** id khoản nợ → số còn lại, để lần trả / thu không bị điều chỉnh tăng quá số nợ */
  debtRemaining?: ReadonlyMap<string, number>
  /** id khoản nợ → tên chủ nợ, để hiện "Trả nợ Ngân hàng ACB" */
  debtNames: ReadonlyMap<string, string>
  /** Chữ hiển thị khi danh sách rỗng — App quyết định vì chỉ App biết có đang lọc hay không */
  emptyMessage: string
  /** Lần góp / rút tiết kiệm, hiện xen trong danh sách theo ngày */
  contributions?: readonly GoalContribution[]
  /** id mục tiêu → tên, để hiện "Góp vào Cưới vợ" */
  goalNames?: ReadonlyMap<string, string>
}

const rowButton = `grid size-8 shrink-0 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`

/** Dòng không thao tác tại đây: dẫn sang trang nơi xử lý (hoãn / bỏ hoãn ở Định kỳ, góp / rút ở Tiết kiệm) */
function GoToLink({ href, name, hint }: { href: string; name: string; hint: string }) {
  return (
    <Link href={href} aria-label={name} title={hint} className={rowButton}>
      <SlidersHorizontal size={15} aria-hidden="true" />
    </Link>
  )
}

/** Dòng điều chỉnh của giao dịch nhập tay: không thao tác riêng (thao tác ở giao dịch gốc) */
function AdjustmentMark() {
  const reason = 'Dòng điều chỉnh: thao tác ở giao dịch gốc'
  return (
    <span role="img" aria-label={reason} title={reason} className="grid size-8 shrink-0 cursor-help place-items-center text-gray-300">
      <SlidersHorizontal size={15} aria-hidden="true" />
    </span>
  )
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
      {/* Lần góp / rút không sửa được: tự góp → hoãn ở Định kỳ; góp tay sai → Góp / Rút phần chênh lệch ở Tiết kiệm */}
      {c.recurringId ? (
        <GoToLink
          href={ROUTES.recurring}
          name={`Xử lý ${label} ${amount} ở trang Định kỳ`}
          hint="Tự góp từ khoản định kỳ: hoãn / bỏ hoãn ở trang Định kỳ"
        />
      ) : (
        <GoToLink
          href={ROUTES.savings}
          name={`Xử lý ${label} ${amount} ở trang Tiết kiệm`}
          hint="Lịch sử góp / rút không sửa được: nhập sai thì Góp hoặc Rút phần chênh lệch ở trang Tiết kiệm"
        />
      )}
    </div>
  )
}

/**
 * Sổ giao dịch: ghi nhận tiền vào / ra, không sửa / xóa dòng nào (số liệu tiền phải nhất quán).
 * - Giao dịch nhập tay: nút Điều chỉnh → điều chỉnh một lần (ghi dòng chênh lệch) hoặc xóa hẳn (nhập nhầm).
 * - Giao dịch khoản định kỳ tự ghi (và dòng hoãn / bỏ hoãn của nó): thao tác ở trang Định kỳ.
 */
export function TransactionList({
  transactions,
  onAdjust,
  onDelete,
  debtRemaining = new Map(),
  emptyMessage,
  debtNames,
  contributions = [],
  goalNames = new Map(),
}: Props) {
  const [adjusting, setAdjusting] = useState<Transaction | null>(null)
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
                        action={
                          original?.recurringId ? (
                            <GoToLink
                              href={ROUTES.recurring}
                              name={`Xử lý ${label} ở trang Định kỳ`}
                              hint="Hoãn / bỏ hoãn kỳ tự ghi ở trang Định kỳ"
                            />
                          ) : (
                            <AdjustmentMark />
                          )
                        }
                      />
                    </li>
                  )
                }
                const label = transactionLabel(tx, debtNames)
                const amountText = `${tx.kind === 'expense' ? '−' : '+'}${formatVND(tx.amount)}`
                const current = effectiveAmount(tx, transactions)
                const adjusted =
                  current === tx.amount && !isAdjusted(tx, transactions)
                    ? undefined
                    : tx.recurringId && current === 0
                      ? 'Đã hoãn kỳ này, đã hoàn lại'
                      : `Đã điều chỉnh còn ${formatVND(current)}`
                return (
                  <li key={ledgerItemId(item)}>
                    <TransactionRow
                      tx={tx}
                      label={label}
                      detail={[tx.note, adjusted].filter(Boolean).join('. ') || undefined}
                      action={
                        tx.recurringId ? (
                          <GoToLink
                            href={ROUTES.recurring}
                            name={`Xử lý ${label} ${amountText} ngày ${tx.date} ở trang Định kỳ`}
                            hint="Tự ghi từ khoản định kỳ: hoãn / bỏ hoãn kỳ này ở trang Định kỳ"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAdjusting(tx)}
                            aria-label={`Điều chỉnh ${label} ${amountText} ngày ${tx.date}`}
                            title={isAdjusted(tx, transactions) ? 'Đã điều chỉnh một lần: chỉ còn xóa' : 'Điều chỉnh hoặc xóa'}
                            className={rowButton}
                          >
                            <SlidersHorizontal size={15} aria-hidden="true" />
                          </button>
                        )
                      }
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {adjusting && (
        <EditDialog title="Điều chỉnh giao dịch" onClose={() => setAdjusting(null)}>
          <AdjustForm
            original={adjusting}
            label={transactionLabel(adjusting, debtNames)}
            current={effectiveAmount(adjusting, transactions)}
            maxIncrease={isDebtLinked(adjusting) && adjusting.debtId !== null ? (debtRemaining.get(adjusting.debtId) ?? null) : null}
            canAdjust={!isAdjusted(adjusting, transactions)}
            onSubmit={async (input) => {
              const error = await onAdjust(input)
              // Cập nhật state sau await → bọc startTransition (vẫn trong action của form)
              if (!error) startTransition(() => setAdjusting(null))
              return error
            }}
            onDelete={async () => {
              const error = await onDelete(adjusting.id)
              if (!error) startTransition(() => setAdjusting(null))
              return error
            }}
          />
        </EditDialog>
      )}
    </div>
  )
}
