import { Plus } from 'lucide-react'
import { useOptimistic } from 'react'
import { RecurringForm } from '../components/RecurringForm'
import { RecurringItem } from '../components/RecurringItem'
import { formatVND, todayISO } from '../lib/format'
import { debtOptions } from '../lib/debt'
import { goalOptions } from '../lib/goals'
import { autoPlanOf, isRecurringDebt, recurringTotals, ruleRemaining, sortRecurring } from '../lib/recurring'
import { focusRing } from '../lib/styles'
import type { Debt } from '../types/debt'
import type { GoalContribution, SavingsGoal } from '../types/goal'
import type { NewTarget, Recurring, RecurringInput, RecurringRecord, SkipAction } from '../types/recurring'
import type { Transaction } from '../types/transaction'

interface Props {
  rules: readonly Recurring[]
  /** Để gắn khoản định kỳ với khoản nợ / cho vay và biết khoản nào đã trả đủ */
  debts: readonly Debt[]
  transactions: readonly Transaction[]
  /** Để gắn khoản tiết kiệm định kỳ với mục tiêu và biết mục tiêu nào đã đạt */
  goals: readonly SavingsGoal[]
  contributions: readonly GoalContribution[]
  /** `newTarget`: form chọn "+ Tạo … mới" → App tạo mục tiêu / khoản nợ trước rồi mới tạo khoản định kỳ */
  onAdd: (input: RecurringInput, newTarget?: NewTarget) => Promise<string | null>
  onToggle: (rule: Recurring) => Promise<void>
  /** Hoãn kỳ tới / bỏ hoãn */
  onSkip: (rule: Recurring, action: SkipAction) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onEdit: (id: string, input: RecurringInput, newTarget?: NewTarget) => Promise<string | null>
}

export function RecurringPage({ rules, debts, transactions, goals, contributions, onAdd, onToggle, onSkip, onDelete, onEdit }: Props) {
  const [optimisticRules, removeOptimistic] = useOptimistic(rules, (state, id: string) => state.filter((r) => r.id !== id))
  const today = todayISO()
  const totals = recurringTotals(optimisticRules)
  const sorted = sortRecurring(optimisticRules)
  const options = debtOptions(debts, transactions, today)
  const goalChoices = goalOptions(goals, contributions)
  const debtNames = new Map(debts.map((d) => [d.id, d.creditor]))
  const goalNames = new Map(goals.map((g) => [g.id, g.name]))
  const ctx = { debts, transactions, goals, contributions }
  /** Các lần đã tự ghi của một khoản định kỳ, mới nhất trước */
  const recordsOf = (ruleId: string): RecurringRecord[] =>
    [...transactions, ...contributions]
      .filter((e) => e.recurringId === ruleId)
      .map((e) => ({ id: e.id, date: e.date, amount: Math.abs(e.amount) }))
      .toSorted((a, b) => b.date.localeCompare(a.date))
  /** Tên khoản nợ / mục tiêu mà khoản định kỳ trỏ tới */
  const targetName = (rule: Recurring) =>
    rule.kind === 'saving' ? goalNames.get(rule.goalId) : isRecurringDebt(rule) ? debtNames.get(rule.debtId) : undefined

  const figures = [
    { label: 'Thu cố định', value: `+${formatVND(totals.income)}`, className: 'text-income' },
    { label: 'Chi cố định', value: `−${formatVND(totals.expense)}`, className: 'text-expense' },
    // Chỉ hiện khi có khoản tiết kiệm định kỳ — đa số người dùng không cần cột này
    ...(totals.saving > 0 ? [{ label: 'Để dành', value: formatVND(totals.saving), className: 'text-accent' }] : []),
    {
      label: 'Còn lại mỗi tháng',
      value: `${totals.net < 0 ? '−' : ''}${formatVND(Math.abs(totals.net))}`,
      className: totals.net < 0 ? 'text-expense' : 'text-gray-900',
    },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Định kỳ · Quản lý chi tiêu</title>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Khoản định kỳ</h1>
        <p className="text-gray-600">Lương, tiền nhà, trả góp… Đến ngày, app tự ghi vào Chi tiêu, bạn không cần nhập lại.</p>
      </div>

      {optimisticRules.length > 0 && (
        <dl
          aria-label="Tổng định kỳ mỗi tháng"
          className={`grid divide-y divide-gray-100 rounded-xl border border-gray-200 bg-surface sm:divide-x sm:divide-y-0 ${
            figures.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          }`}
        >
          {figures.map((f) => (
            <div key={f.label} className="flex items-baseline justify-between gap-3 px-5 py-3 sm:block sm:py-4">
              <dt className="text-sm text-gray-500">{f.label}</dt>
              <dd className={`text-lg font-semibold tabular-nums sm:mt-1 sm:text-xl ${f.className}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <details className="group rounded-xl border border-gray-200 bg-surface" open={rules.length === 0}>
        <summary
          className={`flex cursor-pointer list-none items-center gap-2 rounded-xl px-5 py-3.5 font-medium ${focusRing} [&::-webkit-details-marker]:hidden`}
        >
          <Plus size={18} aria-hidden="true" className="text-accent transition-transform group-open:rotate-45 motion-reduce:transition-none" />
          Thêm khoản định kỳ
        </summary>
        <div className="border-t border-gray-100 px-5 pt-4 pb-5">
          <RecurringForm onSubmit={onAdd} debts={options} goals={goalChoices} />
        </div>
      </details>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-gray-500">
          Chưa có khoản định kỳ nào. Thêm lương hoặc tiền nhà để app tự ghi mỗi tháng.
        </p>
      ) : (
        <section aria-labelledby="recurring-list" className="rounded-xl border border-gray-200 bg-surface px-5">
          <h2 id="recurring-list" className="sr-only">
            Danh sách khoản định kỳ
          </h2>
          <ul className="divide-y divide-gray-100">
            {sorted.map((rule) => (
              <li key={rule.id}>
                <RecurringItem
                  rule={rule}
                  plan={autoPlanOf(rule, ruleRemaining(rule, ctx, today), { transactions, contributions }, today)}
                  records={recordsOf(rule.id)}
                  onSkip={(action) => onSkip(rule, action)}
                  targetName={targetName(rule)}
                  settled={!rule.active && ruleRemaining(rule, ctx, today) === 0}
                  debtOptions={options}
                  goalOptions={goalChoices}
                  onToggle={() => onToggle(rule)}
                  onEdit={(input, newTarget) => (newTarget ? onEdit(rule.id, input, newTarget) : onEdit(rule.id, input))}
                  onDelete={async () => {
                    removeOptimistic(rule.id)
                    await onDelete(rule.id)
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
