import { Plus } from 'lucide-react'
import { useOptimistic } from 'react'
import { formatVND, todayISO } from '../lib/format'
import { contributionsOf, goalProgress, sortGoals, summarizeGoals } from '../lib/goals'
import { focusRing } from '../lib/styles'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import { autoPlanOf } from '../lib/recurring'
import type { Recurring } from '../types/recurring'
import { GoalCard } from '../components/GoalCard'
import { GoalForm } from '../components/GoalForm'

interface Props {
  goals: readonly SavingsGoal[]
  contributions: readonly GoalContribution[]
  /** Khoản định kỳ — để hiện lịch tự góp trên từng mục tiêu */
  recurring: readonly Recurring[]
  onAddGoal: (input: SavingsGoalInput) => Promise<string | null>
  onEditGoal: (id: string, input: SavingsGoalInput) => Promise<string | null>
  onDeleteGoal: (id: string) => Promise<void>
  onContribute: (input: GoalContributionInput) => Promise<string | null>
  onDeleteContribution: (id: string) => Promise<void>
  /** Hoãn kỳ tới / bỏ hoãn của khoản tự góp */
  onSkip: (rule: Recurring, skip: boolean) => Promise<void>
}

export function SavingsPage({ goals, contributions, recurring, onAddGoal, onEditGoal, onDeleteGoal, onContribute, onDeleteContribution, onSkip }: Props) {
  const [optimisticGoals, removeOptimistic] = useOptimistic(goals, (state, id: string) => state.filter((g) => g.id !== id))

  const today = todayISO()
  const totals = summarizeGoals(optimisticGoals, contributions)
  const sorted = sortGoals(optimisticGoals, contributions)
  const percent = totals.target === 0 ? 0 : Math.min(100, Math.round((totals.saved / totals.target) * 100))
  const reached = optimisticGoals.filter((g) => goalProgress(g, contributions, today).isReached).length

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Tiết kiệm · Quản lý chi tiêu</title>
      <h1 className="text-2xl font-bold">Mục tiêu tiết kiệm</h1>

      {optimisticGoals.length > 0 && (
        <section aria-label="Tổng quan tiết kiệm" className="space-y-3">
          <div>
            <p className="text-sm text-gray-600">Đã để dành</p>
            <p className="text-4xl font-semibold tracking-tight text-gray-900">{formatVND(totals.saved)}</p>
          </div>
          <div
            role="progressbar"
            aria-label="Đã để dành trên tổng mục tiêu"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${percent}%`}
            className="h-2.5 max-w-xl overflow-hidden rounded-full bg-gray-200"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-sm text-gray-600">
            Trên tổng {formatVND(totals.target)} của {optimisticGoals.length} mục tiêu ({percent}%)
            {reached > 0 && `, ${reached} mục tiêu đã đạt`}
          </p>
        </section>
      )}

      <details className="group rounded-xl border border-gray-200 bg-surface" open={goals.length === 0}>
        <summary
          className={`flex cursor-pointer list-none items-center gap-2 rounded-xl px-5 py-3.5 font-medium ${focusRing} [&::-webkit-details-marker]:hidden`}
        >
          <Plus size={18} aria-hidden="true" className="text-accent transition-transform group-open:rotate-45 motion-reduce:transition-none" />
          Thêm mục tiêu
        </summary>
        <div className="border-t border-gray-100 px-5 pt-4 pb-5">
          <GoalForm onSubmit={onAddGoal} />
        </div>
      </details>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-gray-500">
          Chưa có mục tiêu nào. Đặt một mục tiêu như quỹ dự phòng hay một chuyến đi, rồi góp dần mỗi tháng.
        </p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((goal) => {
            const progress = goalProgress(goal, contributions, today)
            return (
            <li key={goal.id}>
              <GoalCard
                goal={goal}
                progress={progress}
                history={contributionsOf(goal.id, contributions)}
                autoPlans={recurring
                  .filter((r) => r.active && r.kind === 'saving' && r.goalId === goal.id)
                  .map((r) => autoPlanOf(r, progress.remaining, contributions, today))}
                onSkip={onSkip}
                onContribute={onContribute}
                onDeleteContribution={onDeleteContribution}
                onEdit={(input) => onEditGoal(goal.id, input)}
                onDelete={async () => {
                  removeOptimistic(goal.id)
                  await onDeleteGoal(goal.id)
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
