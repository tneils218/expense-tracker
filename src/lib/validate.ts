import type { Budget } from '../types/budget'
import type { Debt } from '../types/debt'
import type { GoalContribution, SavingsGoal } from '../types/goal'
import type { Recurring } from '../types/recurring'
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  REGULAR_EXPENSE_CATEGORIES,
  REGULAR_INCOME_SOURCES,
  type ExpenseCategory,
  type IncomeSource,
  type RegularExpenseCategory,
  type RegularIncomeSource,
  type Transaction,
} from '../types/transaction'

// `readonly string[]` để gọi được .includes với string bất kỳ, rồi thu hẹp bằng type guard.
export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(v)
}

export function isRegularExpenseCategory(v: unknown): v is RegularExpenseCategory {
  return typeof v === 'string' && (REGULAR_EXPENSE_CATEGORIES as readonly string[]).includes(v)
}

export function isIncomeSource(v: unknown): v is IncomeSource {
  return typeof v === 'string' && (INCOME_SOURCES as readonly string[]).includes(v)
}

export function isRegularIncomeSource(v: unknown): v is RegularIncomeSource {
  return typeof v === 'string' && (REGULAR_INCOME_SOURCES as readonly string[]).includes(v)
}

const isDebtId = (v: unknown) => v === null || (typeof v === 'string' && v !== '')

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export function isTransaction(v: unknown): v is Transaction {
  if (!isRecord(v)) return false
  const { id, amount, date, note, kind, adjustsId } = v
  const isAdjustment = typeof adjustsId === 'string' && adjustsId !== ''
  const baseOk =
    typeof id === 'string' &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    // Giao dịch gốc > 0; dòng điều chỉnh khác 0 (âm = giảm)
    (isAdjustment ? amount !== 0 : amount > 0) &&
    (adjustsId === undefined || isAdjustment) &&
    typeof date === 'string' &&
    ISO_DATE.test(date) &&
    (note === undefined || typeof note === 'string') &&
    (v.recurringId === undefined || (typeof v.recurringId === 'string' && v.recurringId !== ''))
  if (!baseOk) return false
  if (kind === 'expense') {
    // Trả nợ bắt buộc có debtId; chi thường thì không cần.
    if (v.category === 'debt') return isDebtId(v.debtId)
    return isRegularExpenseCategory(v.category)
  }
  if (kind === 'income') {
    // Thu nợ (người khác trả mình) cũng bắt buộc có debtId
    if (v.source === 'debt') return isDebtId(v.debtId)
    return isRegularIncomeSource(v.source)
  }
  return false
}

export function isTransactionArray(v: unknown): v is Transaction[] {
  return Array.isArray(v) && v.every(isTransaction)
}

export function isDebt(v: unknown): v is Debt {
  if (!isRecord(v)) return false
  const { id, direction, creditor, amount, startDate, dueDate, note } = v
  return (
    typeof id === 'string' &&
    (direction === 'owe' || direction === 'lent') &&
    typeof creditor === 'string' &&
    creditor !== '' &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount > 0 &&
    typeof startDate === 'string' &&
    ISO_DATE.test(startDate) &&
    (dueDate === undefined || (typeof dueDate === 'string' && ISO_DATE.test(dueDate))) &&
    (note === undefined || typeof note === 'string')
  )
}

export function isDebtArray(v: unknown): v is Debt[] {
  return Array.isArray(v) && v.every(isDebt)
}

export const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/

export function isRecurring(v: unknown): v is Recurring {
  if (!isRecord(v)) return false
  const { id, name, amount, dayOfMonth, startMonth, lastPeriod, active, note, kind } = v
  const baseOk =
    typeof id === 'string' &&
    typeof name === 'string' &&
    name !== '' &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount > 0 &&
    typeof dayOfMonth === 'number' &&
    Number.isInteger(dayOfMonth) &&
    dayOfMonth >= 1 &&
    dayOfMonth <= 31 &&
    typeof startMonth === 'string' &&
    MONTH_KEY.test(startMonth) &&
    (lastPeriod === null || (typeof lastPeriod === 'string' && MONTH_KEY.test(lastPeriod))) &&
    typeof active === 'boolean' &&
    (note === undefined || typeof note === 'string')
  if (!baseOk) return false
  // Khoản trả / thu nợ định kỳ phải trỏ tới một khoản nợ (khác giao dịch: không chấp nhận null)
  const hasDebt = typeof v.debtId === 'string' && v.debtId !== ''
  if (kind === 'expense') return v.category === 'debt' ? hasDebt : isRegularExpenseCategory(v.category)
  if (kind === 'income') return v.source === 'debt' ? hasDebt : isRegularIncomeSource(v.source)
  if (kind === 'saving') return typeof v.goalId === 'string' && v.goalId !== ''
  return false
}

export function isBudget(v: unknown): v is Budget {
  if (!isRecord(v)) return false
  const { id, category, amount } = v
  return (
    typeof id === 'string' &&
    isRegularExpenseCategory(category) &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount > 0
  )
}

export function isSavingsGoal(v: unknown): v is SavingsGoal {
  if (!isRecord(v)) return false
  const { id, name, target, deadline, note } = v
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    name !== '' &&
    typeof target === 'number' &&
    Number.isFinite(target) &&
    target > 0 &&
    (deadline === undefined || (typeof deadline === 'string' && ISO_DATE.test(deadline))) &&
    (note === undefined || typeof note === 'string')
  )
}

export function isGoalContribution(v: unknown): v is GoalContribution {
  if (!isRecord(v)) return false
  const { id, goalId, amount, date, note, recurringId, adjustsId } = v
  return (
    (recurringId === undefined || (typeof recurringId === 'string' && recurringId !== '')) &&
    (adjustsId === undefined || (typeof adjustsId === 'string' && adjustsId !== '')) &&
    typeof id === 'string' &&
    typeof goalId === 'string' &&
    goalId !== '' &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount !== 0 &&
    typeof date === 'string' &&
    ISO_DATE.test(date) &&
    (note === undefined || typeof note === 'string')
  )
}
