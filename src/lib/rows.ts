// Chuyển đổi giữa dòng DB (snake_case, null) và kiểu của app (camelCase, field tùy chọn).
import type { Budget } from '../types/budget'
import type { BudgetRow, Database, DebtRow, GoalContributionRow, RecurringRow, SavingsGoalRow, TransactionRow } from '../types/database'
import type { Debt, DebtInput } from '../types/debt'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import type { PlannedOccurrence, Recurring, RecurringInput, RecurringSaving } from '../types/recurring'
import type { Transaction, TransactionInput } from '../types/transaction'
import { isBudget, isDebt, isGoalContribution, isRecurring, isSavingsGoal, isTransaction } from './validate'

type Tables = Database['public']['Tables']
export type TransactionInsert = Tables['transactions']['Insert']
export type DebtInsert = Tables['debts']['Insert']
export type RecurringInsert = Tables['recurring']['Insert']
export type TransactionUpdate = Tables['transactions']['Update']
export type SavingsGoalInsert = Tables['savings_goals']['Insert']
export type GoalContributionInsert = Tables['goal_contributions']['Insert']

/** null → bỏ hẳn key (exactOptionalPropertyTypes không cho note: undefined) */
const optional = <K extends string>(key: K, value: string | null) =>
  (value === null || value === '' ? {} : { [key]: value }) as Partial<Record<K, string>>
// `as` ở trên an toàn: object rỗng hoặc có đúng một key K kiểu string.

/** Dòng DB → Transaction; dòng sai dạng (không nên xảy ra nhờ check constraint) → null */
export function rowToTransaction(row: TransactionRow): Transaction | null {
  const candidate: unknown = {
    id: row.id,
    kind: row.kind,
    amount: row.amount,
    date: row.date,
    ...optional('note', row.note),
    ...optional('recurringId', row.recurring_id),
    ...(row.kind === 'income' ? { source: row.source } : { category: row.category }),
    ...(row.category === 'debt' || row.source === 'debt' ? { debtId: row.debt_id } : {}),
  }
  return isTransaction(candidate) ? candidate : null
}

export function transactionToInsert(input: TransactionInput): TransactionInsert {
  const base = {
    kind: input.kind,
    amount: input.amount,
    date: input.date,
    note: input.note ?? null,
    recurring_id: input.recurringId ?? null,
    period: null,
  }
  if (input.kind === 'income') return { ...base, source: input.source, category: null, debt_id: input.source === 'debt' ? input.debtId : null }
  return { ...base, source: null, category: input.category, debt_id: input.category === 'debt' ? input.debtId : null }
}

/**
 * Cột cập nhật khi sửa giao dịch: như insert nhưng KHÔNG đụng recurring_id / period —
 * giao dịch tự tạo từ khoản định kỳ vẫn giữ liên kết và ràng buộc chống ghi trùng.
 */
export function transactionToUpdate(input: TransactionInput): TransactionUpdate {
  const { recurring_id: _recurringId, period: _period, ...rest } = transactionToInsert(input)
  return rest
}

export function rowToBudget(row: BudgetRow): Budget | null {
  const candidate: unknown = { id: row.id, category: row.category, amount: row.amount }
  return isBudget(candidate) ? candidate : null
}

export function rowToDebt(row: DebtRow): Debt | null {
  const candidate: unknown = {
    id: row.id,
    direction: row.direction,
    creditor: row.creditor,
    amount: row.amount,
    startDate: row.start_date,
    ...optional('dueDate', row.due_date),
    ...optional('note', row.note),
  }
  return isDebt(candidate) ? candidate : null
}

export function debtToInsert(input: DebtInput): DebtInsert {
  return {
    direction: input.direction,
    creditor: input.creditor,
    amount: input.amount,
    start_date: input.startDate,
    due_date: input.dueDate ?? null,
    note: input.note ?? null,
  }
}

export function rowToRecurring(row: RecurringRow): Recurring | null {
  const candidate: unknown = {
    id: row.id,
    name: row.name,
    kind: row.kind,
    amount: row.amount,
    dayOfMonth: row.day_of_month,
    startMonth: row.start_month,
    lastPeriod: row.last_period,
    active: row.active,
    ...optional('note', row.note),
    ...(row.kind === 'income' ? { source: row.source } : row.kind === 'expense' ? { category: row.category } : {}),
    ...(row.debt_id !== null ? { debtId: row.debt_id } : {}),
    ...(row.goal_id !== null ? { goalId: row.goal_id } : {}),
  }
  return isRecurring(candidate) ? candidate : null
}

export function recurringToInsert(input: RecurringInput): RecurringInsert {
  const base = {
    name: input.name,
    kind: input.kind,
    amount: input.amount,
    day_of_month: input.dayOfMonth,
    start_month: input.startMonth,
    note: input.note ?? null,
  }
  if (input.kind === 'saving') return { ...base, source: null, category: null, debt_id: null, goal_id: input.goalId }
  if (input.kind === 'income') {
    return { ...base, source: input.source, category: null, debt_id: input.source === 'debt' ? input.debtId : null, goal_id: null }
  }
  return { ...base, source: null, category: input.category, debt_id: input.category === 'debt' ? input.debtId : null, goal_id: null }
}

/** Một lần đến hạn của khoản định kỳ thu / chi → dòng giao dịch (kèm recurring_id + period cho ràng buộc unique) */
export function occurrenceToInsert(rule: Exclude<Recurring, RecurringSaving>, occ: PlannedOccurrence): TransactionInsert {
  const base = {
    kind: rule.kind,
    // Khoản trả nợ có thể nhỏ hơn số định kỳ ở lần cuối (không trả vượt số còn lại)
    amount: occ.amount,
    date: occ.date,
    note: rule.name,
    recurring_id: rule.id,
    period: occ.period,
  }
  if (rule.kind === 'income') {
    return { ...base, source: rule.source, category: null, debt_id: rule.source === 'debt' ? rule.debtId : null }
  }
  return { ...base, source: null, category: rule.category, debt_id: rule.category === 'debt' ? rule.debtId : null }
}

/** Bỏ các dòng null (sai dạng) và báo ra console để dễ phát hiện. */
export function compact<T>(items: readonly (T | null)[], what: string): T[] {
  const ok = items.filter((x): x is T => x !== null)
  if (ok.length !== items.length) console.warn(`Bỏ qua ${items.length - ok.length} ${what} sai dạng`)
  return ok
}

export function rowToGoal(row: SavingsGoalRow): SavingsGoal | null {
  const candidate: unknown = {
    id: row.id,
    name: row.name,
    target: row.target,
    ...optional('deadline', row.deadline),
    ...optional('note', row.note),
  }
  return isSavingsGoal(candidate) ? candidate : null
}

export function goalToInsert(input: SavingsGoalInput): SavingsGoalInsert {
  return { name: input.name, target: input.target, deadline: input.deadline ?? null, note: input.note ?? null }
}

export function rowToContribution(row: GoalContributionRow): GoalContribution | null {
  const candidate: unknown = {
    id: row.id,
    goalId: row.goal_id,
    amount: row.amount,
    date: row.date,
    ...optional('note', row.note),
    ...optional('recurringId', row.recurring_id),
  }
  return isGoalContribution(candidate) ? candidate : null
}

/** Lần góp tay: không có recurring_id / period */
export function contributionToInsert(input: GoalContributionInput): GoalContributionInsert {
  return { goal_id: input.goalId, amount: input.amount, date: input.date, note: input.note ?? null, recurring_id: null, period: null }
}

/** Một lần đến hạn của khoản định kỳ tiết kiệm → lần góp (kèm recurring_id + period chống góp trùng) */
export function occurrenceToContribution(rule: RecurringSaving, occ: PlannedOccurrence): GoalContributionInsert {
  return { goal_id: rule.goalId, amount: occ.amount, date: occ.date, note: rule.name, recurring_id: rule.id, period: occ.period }
}
