import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import { daysBetween } from './debt'
import { formatVND } from './format'
import { formText } from './transactionForm'
import { ISO_DATE } from './validate'

export interface GoalProgress {
  /** Tổng góp trừ tổng rút (không âm) */
  saved: number
  remaining: number
  /** 0–100, làm tròn */
  percent: number
  isReached: boolean
  /** Có hạn, đã qua hạn và chưa đạt */
  isOverdue: boolean
  /** Số ngày tới hạn (âm = đã quá); null nếu không có hạn hoặc đã đạt */
  daysLeft: number | null
  /** Số tháng còn lại tính cả tháng này (≥ 1); null nếu không có hạn, đã đạt hoặc đã quá hạn */
  monthsLeft: number | null
  /** Cần để dành mỗi tháng để kịp hạn (làm tròn lên nghìn đồng); null khi monthsLeft là null */
  perMonth: number | null
}

/** Số tháng lịch từ tháng của a tới tháng của b (yyyy-mm-dd) */
function monthsBetween(a: string, b: string): number {
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + (Number(b.slice(5, 7)) - Number(a.slice(5, 7)))
}

export function goalSaved(goal: SavingsGoal, contributions: readonly GoalContribution[]): number {
  const sum = contributions.reduce((acc, c) => (c.goalId === goal.id ? acc + c.amount : acc), 0)
  return Math.max(0, sum)
}

export function goalProgress(goal: SavingsGoal, contributions: readonly GoalContribution[], today: string): GoalProgress {
  const saved = goalSaved(goal, contributions)
  const remaining = Math.max(0, goal.target - saved)
  const isReached = remaining === 0
  const daysLeft = isReached || goal.deadline === undefined ? null : daysBetween(today, goal.deadline)
  const isOverdue = daysLeft !== null && daysLeft < 0
  const monthsLeft = daysLeft === null || isOverdue || goal.deadline === undefined ? null : monthsBetween(today, goal.deadline) + 1
  return {
    saved,
    remaining,
    percent: Math.min(100, Math.round((saved / goal.target) * 100)),
    isReached,
    isOverdue,
    daysLeft,
    monthsLeft,
    perMonth: monthsLeft === null ? null : Math.ceil(remaining / monthsLeft / 1000) * 1000,
  }
}

export function summarizeGoals(goals: readonly SavingsGoal[], contributions: readonly GoalContribution[]) {
  return goals.reduce(
    (acc, g) => ({ target: acc.target + g.target, saved: acc.saved + goalSaved(g, contributions) }),
    { target: 0, saved: 0 },
  )
}

/** Chưa đạt lên trước; trong nhóm đó hạn gần nhất trước (không có hạn xuống cuối), rồi theo tên. */
export function sortGoals(goals: readonly SavingsGoal[], contributions: readonly GoalContribution[]): SavingsGoal[] {
  const rank = (g: SavingsGoal) => (goalSaved(g, contributions) >= g.target ? 1 : 0)
  return goals.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31') ||
      a.name.localeCompare(b.name, 'vi'),
  )
}

/** Lịch sử góp / rút của một mục tiêu, mới nhất trước */
export function contributionsOf(goalId: string, contributions: readonly GoalContribution[]): GoalContribution[] {
  return contributions.filter((c) => c.goalId === goalId).toSorted((a, b) => b.date.localeCompare(a.date))
}

export function parseGoalForm(formData: FormData): SavingsGoalInput | string {
  const name = formText(formData, 'name')
  const target = Number(formText(formData, 'target'))
  const deadline = formText(formData, 'deadline')
  const note = formText(formData, 'note')

  if (!name) return 'Nhập tên mục tiêu'
  if (!Number.isFinite(target) || target <= 0) return 'Số tiền mục tiêu phải lớn hơn 0'
  if (deadline && !ISO_DATE.test(deadline)) return 'Hạn không hợp lệ, nhập theo dạng dd/mm/yyyy'

  return { name, target, ...(deadline ? { deadline } : {}), ...(note ? { note } : {}) }
}

/**
 * Form góp / rút → lần góp (số dương) hoặc lần rút (số âm), hoặc thông báo lỗi.
 * Nút "Rút" gửi `mode=withdraw` (name/value của nút submit có trong FormData).
 */
export function parseContributionForm(formData: FormData, goalId: string, saved: number): GoalContributionInput | string {
  const withdraw = formText(formData, 'mode') === 'withdraw'
  const amount = Number(formText(formData, 'amount'))
  const date = formText(formData, 'date')

  if (!Number.isFinite(amount) || amount <= 0) return withdraw ? 'Số tiền rút phải lớn hơn 0' : 'Số tiền góp phải lớn hơn 0'
  if (withdraw && amount > saved) return `Không thể rút quá số đã để dành (${formatVND(saved)})`
  if (!ISO_DATE.test(date)) return 'Ngày không hợp lệ'

  return { goalId, amount: withdraw ? -amount : amount, date }
}

/** Một lựa chọn trong ô "Mục tiêu" của form định kỳ tiết kiệm */
export interface GoalOption {
  id: string
  name: string
  /** "Quỹ dự phòng (còn thiếu 18.000.000 ₫)" / "Tai nghe (đã đạt)" */
  label: string
}

export function goalOptions(goals: readonly SavingsGoal[], contributions: readonly GoalContribution[]): GoalOption[] {
  return sortGoals(goals, contributions).map((goal) => {
    const remaining = Math.max(0, goal.target - goalSaved(goal, contributions))
    return { id: goal.id, name: goal.name, label: `${goal.name} (${remaining > 0 ? `còn thiếu ${formatVND(remaining)}` : 'đã đạt'})` }
  })
}

/** Giá trị của lựa chọn "Tạo mục tiêu mới" trong ô chọn mục tiêu (form định kỳ tiết kiệm) */
export const NEW_GOAL = 'new'

/**
 * Mục tiêu tạo ngay trong form định kỳ: các ô goalName / goalTarget / goalDeadline.
 * Dùng lại kiểm tra của form mục tiêu để thông báo lỗi giống hệt trang Tiết kiệm.
 */
export function parseNewGoalFields(formData: FormData): SavingsGoalInput | string {
  const goal = new FormData()
  goal.set('name', formText(formData, 'goalName'))
  goal.set('target', formText(formData, 'goalTarget'))
  goal.set('deadline', formText(formData, 'goalDeadline'))
  return parseGoalForm(goal)
}
