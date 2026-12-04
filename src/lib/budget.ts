// Ngân sách theo danh mục — logic thuần, có test.
import type { Budget } from '../types/budget'
import { REGULAR_EXPENSE_CATEGORIES, type RegularExpenseCategory, type Transaction } from '../types/transaction'
import { toMonthKey } from './format'
import { formText } from './transactionForm'

/** Từ mức này (đã chi / hạn mức) trở lên thì cảnh báo "sắp hết" */
export const BUDGET_WARNING_RATIO = 0.8

export type BudgetLevel = 'ok' | 'warning' | 'over'

export interface BudgetStatus {
  limit: number
  spent: number
  /** limit − spent; âm khi đã vượt */
  remaining: number
  /** Phần trăm đã dùng (có thể > 100), làm tròn */
  percent: number
  level: BudgetLevel
}

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  const ratio = limit > 0 ? spent / limit : 0
  const level: BudgetLevel = spent > limit ? 'over' : ratio >= BUDGET_WARNING_RATIO ? 'warning' : 'ok'
  return { limit, spent, remaining: limit - spent, percent: Math.round(ratio * 100), level }
}

export interface BudgetRow {
  category: RegularExpenseCategory
  /** Khoản hạn mức đã đặt; null = chưa đặt */
  budget: Budget | null
  spent: number
  status: BudgetStatus | null
}

/** Đã chi trong tháng theo từng danh mục chi thường (không tính trả nợ). */
export function spentByCategory(transactions: readonly Transaction[], month: string): Map<RegularExpenseCategory, number> {
  const spent = new Map<RegularExpenseCategory, number>()
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || tx.category === 'debt' || toMonthKey(tx.date) !== month) continue
    spent.set(tx.category, (spent.get(tx.category) ?? 0) + tx.amount)
  }
  return spent
}

const LEVEL_ORDER: Record<BudgetLevel, number> = { over: 0, warning: 1, ok: 2 }

/**
 * Mọi danh mục chi thường kèm hạn mức (nếu có) và số đã chi trong tháng.
 * Thứ tự: có hạn mức trước (vượt → sắp hết → ổn, rồi % giảm dần), chưa đặt sau (chi nhiều trước).
 */
export function budgetRows(budgets: readonly Budget[], transactions: readonly Transaction[], month: string): BudgetRow[] {
  const spent = spentByCategory(transactions, month)
  const byCategory = new Map(budgets.map((b) => [b.category, b]))
  const rows = REGULAR_EXPENSE_CATEGORIES.map((category): BudgetRow => {
    const budget = byCategory.get(category) ?? null
    const amount = spent.get(category) ?? 0
    return { category, budget, spent: amount, status: budget ? budgetStatus(amount, budget.amount) : null }
  })
  return rows.sort((a, b) => {
    if (a.status && b.status) return LEVEL_ORDER[a.status.level] - LEVEL_ORDER[b.status.level] || b.status.percent - a.status.percent
    if (a.status) return -1
    if (b.status) return 1
    return b.spent - a.spent
  })
}

/** Tổng hạn mức và tổng đã chi của các danh mục CÓ hạn mức. */
export function budgetTotals(rows: readonly BudgetRow[]): BudgetStatus | null {
  const withBudget = rows.filter((r) => r.status !== null)
  if (withBudget.length === 0) return null
  const limit = withBudget.reduce((sum, r) => sum + (r.status?.limit ?? 0), 0)
  const spent = withBudget.reduce((sum, r) => sum + r.spent, 0)
  return budgetStatus(spent, limit)
}

/** Form hạn mức → số tiền, hoặc thông báo lỗi. */
export function parseBudgetForm(formData: FormData): number | string {
  const amount = Number(formText(formData, 'amount'))
  if (!Number.isFinite(amount) || amount <= 0) return 'Hạn mức phải lớn hơn 0'
  return amount
}
