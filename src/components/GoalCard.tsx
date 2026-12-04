import { CalendarClock, CircleAlert, CircleCheck, Clock, Lock, Pencil, PiggyBank, Trash2, X } from 'lucide-react'
import { startTransition, useActionState, useState } from 'react'
import { parseContributionForm, type GoalProgress } from '../lib/goals'
import { formatDate, formatVND, todayISO } from '../lib/format'
import { colorTransition, controlClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import type { AutoPlan } from '../lib/recurring'
import type { Recurring } from '../types/recurring'
import { AmountInput } from './AmountInput'
import { DatePicker } from './DatePicker'
import { EditDialog } from './EditDialog'
import { PlanSchedule } from './PlanSchedule'
import { GoalForm } from './GoalForm'

type ContributeState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; amount: string; date: string }

interface Props {
  goal: SavingsGoal
  progress: GoalProgress
  /** Lịch sử góp / rút của mục tiêu này, mới nhất trước */
  history: readonly GoalContribution[]
  /** Lưu lần góp / rút; trả về thông báo lỗi hoặc null */
  onContribute: (input: GoalContributionInput) => Promise<string | null>
  onDeleteContribution: (id: string) => Promise<void>
  onEdit: (input: SavingsGoalInput) => Promise<string | null>
  onDelete: () => Promise<void>
  /** Khoản định kỳ đang tự góp cho mục tiêu này */
  autoPlans?: readonly AutoPlan[]
  /** Hoãn kỳ tới (skip = true) / bỏ hoãn (false) của một khoản định kỳ */
  onSkip?: (rule: Recurring, skip: boolean) => Promise<void>
}

/** Huy hiệu trạng thái: luôn có icon + chữ, không chỉ dựa vào màu. */
function StatusBadge({ progress }: { progress: GoalProgress }) {
  const base = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium'
  if (progress.isReached) {
    return (
      <span className={`${base} bg-income/10 text-income`}>
        <CircleCheck size={14} aria-hidden="true" /> Đã đạt
      </span>
    )
  }
  if (progress.isOverdue && progress.daysLeft !== null) {
    return (
      <span className={`${base} bg-expense/10 text-expense`}>
        <CircleAlert size={14} aria-hidden="true" /> Quá hạn {-progress.daysLeft} ngày
      </span>
    )
  }
  if (progress.daysLeft !== null && progress.daysLeft <= 30) {
    return (
      <span className={`${base} bg-gray-100 text-gray-700`}>
        <Clock size={14} aria-hidden="true" /> {progress.daysLeft === 0 ? 'Hạn hôm nay' : `Còn ${progress.daysLeft} ngày`}
      </span>
    )
  }
  return null
}

export function GoalCard({ goal, progress, history, onContribute, onDeleteContribution, onEdit, onDelete, autoPlans = [], onSkip = async () => {} }: Props) {
  const [editing, setEditing] = useState(false)
  const [state, contributeAction, isPending] = useActionState<ContributeState, FormData>(async (_prev, formData) => {
    const result = parseContributionForm(formData, goal.id, progress.saved)
    const error = typeof result === 'string' ? result : await onContribute(result)
    if (error) return { status: 'error', message: error, amount: formText(formData, 'amount'), date: formText(formData, 'date') }
    return { status: 'success' }
  }, { status: 'idle' })

  const error = state.status === 'error' ? state : null
  const headingId = `goal-${goal.id}`
  const errorId = `goal-${goal.id}-error`

  return (
    <article
      aria-labelledby={headingId}
      className={`space-y-4 rounded-xl border bg-surface p-5 ${progress.isOverdue ? 'border-expense/40' : 'border-gray-200'}`}
    >
      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">
          <PiggyBank size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={headingId} className="font-semibold">
              {goal.name}
            </h3>
            <StatusBadge progress={progress} />
          </div>
          <p className="text-sm text-gray-500">
            {goal.deadline ? (
              <>
                Hạn <span className="whitespace-nowrap">{formatDate(goal.deadline)}</span>
              </>
            ) : (
              'Không đặt hạn'
            )}
          </p>
          {goal.note && <p className="truncate text-sm text-gray-600">{goal.note}</p>}
          {!progress.isReached &&
            autoPlans.map((plan) => (
              <p key={plan.rule.id} className="mt-0.5 flex items-start gap-1.5 text-sm text-gray-600">
                <CalendarClock size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-gray-400" />
                <span>
                  Tự góp <span className="font-medium tabular-nums text-gray-900">{formatVND(plan.rule.amount)}</span> ngày {plan.rule.dayOfMonth} hằng tháng
                </span>
              </p>
            ))}
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Sửa mục tiêu ${goal.name}`}
          className={`grid size-8 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <form action={onDelete}>
          <button
            type="submit"
            aria-label={`Xóa mục tiêu ${goal.name}`}
            className={`grid size-8 place-items-center rounded-full text-gray-400 hover:bg-expense/10 hover:text-expense ${colorTransition} ${focusRing}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </form>
      </header>

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="text-gray-600">
            Đã để dành <span className="font-medium tabular-nums text-gray-900">{formatVND(progress.saved)}</span> /{' '}
            <span className="tabular-nums">{formatVND(goal.target)}</span>
          </span>
          {!progress.isReached && (
            <span className="text-gray-600">
              Còn thiếu <span className="text-base font-semibold tabular-nums text-gray-900">{formatVND(progress.remaining)}</span>
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`Tiến độ ${goal.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-valuetext={`${progress.percent}%`}
          className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
        >
          <div
            className={`h-full rounded-full ${progress.isReached ? 'bg-chart-income' : 'bg-accent'}`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        {progress.perMonth !== null && progress.monthsLeft !== null && (
          <p className="mt-2 text-sm text-gray-600">
            Cần để dành khoảng <span className="font-medium tabular-nums text-gray-900">{formatVND(progress.perMonth)}</span> mỗi tháng
            {progress.monthsLeft > 1 ? ` trong ${progress.monthsLeft} tháng tới` : ' trong tháng này'} để kịp hạn.
          </p>
        )}
      </div>

      {/* Lịch tự trả / góp: dải tháng, dự kiến xong, hoãn kỳ */}
      {!progress.isReached &&
        autoPlans.map((plan) => (
          <PlanSchedule key={plan.rule.id} variant="card" plan={plan} subject={plan.rule.name} onSkip={(skip) => onSkip(plan.rule, skip)} />
        ))}

      <form action={contributeAction} className="space-y-2 rounded-lg bg-gray-50 p-3" noValidate>
        <div className="grid items-start gap-2 sm:grid-cols-[1fr_auto_auto]">
          <AmountInput
            name="amount"
            min={1}
            step={1000}
            aria-label={`Số tiền góp hoặc rút cho ${goal.name}`}
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            placeholder="Số tiền"
            defaultValue={error?.amount ?? ''}
            className={`w-full ${controlClass}`}
          />
          <DatePicker name="date" aria-label={`Ngày góp hoặc rút cho ${goal.name}`} defaultValue={error?.date ?? todayISO()} />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className={`flex-1 rounded bg-accent px-4 py-1.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
            >
              Góp
            </button>
            {/* name/value của nút submit được gửi kèm FormData → parser biết là rút */}
            <button
              type="submit"
              name="mode"
              value="withdraw"
              disabled={isPending || progress.saved === 0}
              className={`flex-1 rounded border border-accent bg-surface px-4 py-1.5 font-medium text-accent hover:bg-accent/10 disabled:opacity-50 ${colorTransition} ${focusRing}`}
            >
              Rút
            </button>
          </div>
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-sm text-expense">
            {error.message}
          </p>
        )}
      </form>

      {history.length > 0 && (
        <details className="group text-sm">
          <summary className={`cursor-pointer rounded text-gray-600 hover:text-gray-900 ${focusRing}`}>
            Lịch sử góp và rút ({history.length})
          </summary>
          <ul className="mt-2 divide-y divide-gray-100">
            {history.map((c) => {
              const deposit = c.amount > 0
              const label = `${deposit ? 'Góp' : 'Rút'} ${formatVND(Math.abs(c.amount))} ngày ${formatDate(c.date)}`
              return (
                <li key={c.id} className="flex items-center gap-3 py-1.5">
                  <span className="text-gray-500 tabular-nums">{formatDate(c.date)}</span>
                  <span className="flex-1 text-gray-600">{deposit ? (c.recurringId ? 'Tự góp' : 'Góp') : 'Rút'}</span>
                  <span className={`font-medium tabular-nums ${deposit ? 'text-income' : 'text-gray-900'}`}>
                    {deposit ? '+' : '−'}
                    {formatVND(Math.abs(c.amount))}
                  </span>
                  {c.recurringId ? (
                    // Lần góp tự động: chỉ mất khi xóa khoản định kỳ (giống giao dịch định kỳ)
                    <span
                      role="img"
                      aria-label={`Không xóa được lần ${label}: do khoản định kỳ tạo`}
                      title="Do khoản định kỳ tạo. Xóa khoản định kỳ sẽ xóa luôn các lần góp này."
                      className="grid size-7 cursor-help place-items-center text-gray-300"
                    >
                      <Lock size={13} aria-hidden="true" />
                    </span>
                  ) : (
                    <form action={() => onDeleteContribution(c.id)}>
                      <button
                        type="submit"
                        aria-label={`Xóa lần ${label}`}
                        className={`grid size-7 place-items-center rounded-full text-gray-400 hover:bg-expense/10 hover:text-expense ${colorTransition} ${focusRing}`}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      )}

      {editing && (
        <EditDialog title={`Sửa mục tiêu ${goal.name}`} onClose={() => setEditing(false)}>
          <GoalForm
            initial={goal}
            onSubmit={async (input) => {
              const error = await onEdit(input)
              if (!error) startTransition(() => setEditing(false))
              return error
            }}
          />
        </EditDialog>
      )}
    </article>
  )
}
