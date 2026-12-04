import { CircleAlert, CircleCheck, Clock, Plus } from 'lucide-react'
import { useOptimistic, useSyncExternalStore } from 'react'
import { debtProgress, debtsOf, isDebtLinked, sortDebts, summarizeDebts } from '../lib/debt'
import { formatVND, todayISO } from '../lib/format'
import { navigate, subscribeUrl } from '../lib/history'
import { autoPlanOf, isRecurringDebt } from '../lib/recurring'
import { DEBT_COPY } from '../lib/labels'
import { colorTransition, focusRing } from '../lib/styles'
import { DEBT_DIRECTIONS, type Debt, type DebtDirection, type DebtInput } from '../types/debt'
import type { Recurring, SkipAction } from '../types/recurring'
import type { DebtLinkedInput, Transaction } from '../types/transaction'
import { DebtCard } from '../components/DebtCard'
import { DebtForm } from '../components/DebtForm'

interface Props {
  debts: readonly Debt[]
  transactions: readonly Transaction[]
  /** Khoản định kỳ — để hiện lịch tự trả / thu trên từng khoản nợ */
  recurring: readonly Recurring[]
  onAddDebt: (input: DebtInput) => Promise<string | null>
  onDeleteDebt: (id: string) => Promise<void>
  onEditDebt: (id: string, input: DebtInput) => Promise<string | null>
  onPay: (input: DebtLinkedInput) => Promise<string | null>
  /** Hoãn kỳ tới / bỏ hoãn của khoản tự trả / thu */
  onSkip: (rule: Recurring, action: SkipAction) => Promise<void>
}

// Tab nằm trên URL (?loai=cho-vay) → tải lại trang / gửi link vẫn mở đúng tab
const TAB_PARAM = 'loai'
const LENT_VALUE = 'cho-vay'

function getDirection(): DebtDirection {
  return new URLSearchParams(window.location.search).get(TAB_PARAM) === LENT_VALUE ? 'lent' : 'owe'
}

function selectDirection(direction: DebtDirection) {
  const params = new URLSearchParams(window.location.search)
  if (direction === 'lent') params.set(TAB_PARAM, LENT_VALUE)
  else params.delete(TAB_PARAM)
  const query = params.toString()
  navigate(`${window.location.pathname}${query ? `?${query}` : ''}`, { replace: true })
}

export function DebtsPage({ debts, transactions, recurring, onAddDebt, onDeleteDebt, onEditDebt, onPay, onSkip }: Props) {
  const direction = useSyncExternalStore(subscribeUrl, getDirection, () => 'owe' as const)
  const copy = DEBT_COPY[direction]
  const [optimisticDebts, removeOptimistic] = useOptimistic(debts, (state, id: string) =>
    state.filter((d) => d.id !== id),
  )

  const today = todayISO()
  const shown = debtsOf(optimisticDebts, direction)
  // Tính trên toàn bộ giao dịch (không phải danh sách đã lọc) — số nợ còn lại không phụ thuộc bộ lọc.
  const totals = summarizeDebts(shown, transactions, today)
  const sorted = sortDebts(shown, transactions, today)
  const progresses = shown.map((d) => debtProgress(d, transactions, today))
  const counts = {
    open: progresses.filter((p) => !p.isPaidOff).length,
    overdue: progresses.filter((p) => p.isOverdue).length,
    done: progresses.filter((p) => p.isPaidOff).length,
  }
  const paidPercent = totals.total === 0 ? 0 : Math.min(100, Math.round((totals.paid / totals.total) * 100))
  const verb = copy.pay.toLowerCase()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Nợ · Quản lý chi tiêu</title>
      <h1 className="text-2xl font-bold">Nợ</h1>

      {/* Hai tab là bộ lọc trên cùng một trang → nhóm nút bật/tắt (aria-pressed), không cần tabpanel */}
      <div role="group" aria-label="Loại khoản nợ" className="grid max-w-md grid-cols-2 rounded-lg bg-gray-100 p-1">
        {DEBT_DIRECTIONS.map((d) => {
          const active = d === direction
          const open = debtsOf(optimisticDebts, d).filter((debt) => !debtProgress(debt, transactions, today).isPaidOff).length
          return (
            <button
              key={d}
              type="button"
              aria-pressed={active}
              onClick={() => selectDirection(d)}
              className={`rounded-md px-3 py-2 text-sm font-medium ${colorTransition} ${focusRing} ${
                active ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {DEBT_COPY[d].tab}
              {open > 0 && <span className="ml-1.5 tabular-nums text-gray-500">{open}</span>}
            </button>
          )
        })}
      </div>

      {shown.length > 0 && (
        <section aria-label={`Tổng quan ${copy.tab.toLowerCase()}`} className="space-y-3">
          <div>
            <p className="text-sm text-gray-600">{copy.remaining}</p>
            <p className="text-4xl font-semibold tracking-tight text-gray-900">{formatVND(totals.remaining)}</p>
          </div>
          <div
            role="progressbar"
            aria-label={`${copy.paid} trên tổng số`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={paidPercent}
            aria-valuetext={`${paidPercent}%`}
            className="h-2.5 max-w-xl overflow-hidden rounded-full bg-gray-200"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${paidPercent}%` }} />
          </div>
          <p className="text-sm text-gray-600">
            {copy.paid} {formatVND(totals.paid)} trên tổng {formatVND(totals.total)} ({paidPercent}%)
          </p>
          <ul className="flex flex-wrap gap-2 text-sm">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-gray-700 ring-1 ring-gray-200">
              <Clock size={14} aria-hidden="true" /> {counts.open} đang {verb}
            </li>
            {counts.overdue > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-expense/10 px-3 py-1 font-medium text-expense">
                <CircleAlert size={14} aria-hidden="true" /> {counts.overdue} quá hạn
              </li>
            )}
            {counts.done > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-income/10 px-3 py-1 text-income">
                <CircleCheck size={14} aria-hidden="true" /> {counts.done} {copy.done.toLowerCase()}
              </li>
            )}
          </ul>
        </section>
      )}

      {/* key theo chiều → đổi tab là mount lại form, lỗi cũ không dính sang */}
      <details key={direction} className="group rounded-xl border border-gray-200 bg-surface" open={shown.length === 0}>
        <summary
          className={`flex cursor-pointer list-none items-center gap-2 rounded-xl px-5 py-3.5 font-medium ${focusRing} [&::-webkit-details-marker]:hidden`}
        >
          <Plus size={18} aria-hidden="true" className="text-accent transition-transform group-open:rotate-45 motion-reduce:transition-none" />
          {copy.add}
        </summary>
        <div className="border-t border-gray-100 px-5 pt-4 pb-5">
          <DebtForm direction={direction} onSubmit={onAddDebt} />
        </div>
      </details>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-gray-500">{copy.empty}</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((debt) => {
            const progress = debtProgress(debt, transactions, today)
            return (
            <li key={debt.id}>
              <DebtCard
                debt={debt}
                progress={progress}
                history={transactions.filter((tx) => isDebtLinked(tx) && tx.debtId === debt.id)}
                autoPlans={recurring
                  .filter((r) => isRecurringDebt(r) && r.debtId === debt.id)
                  .map((r) => autoPlanOf(r, progress.remaining, { transactions }, today))
                  // Khoản đã tự dừng (trả đủ) vẫn hiện nếu lần trả cuối còn hoãn được
                  .filter((plan) => plan.rule.active || plan.recorded !== null)}
                onSkip={onSkip}
                onPay={onPay}
                onEdit={(input) => onEditDebt(debt.id, input)}
                onDelete={async () => {
                  removeOptimistic(debt.id)
                  await onDeleteDebt(debt.id)
                }}
              />
            </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
