import type { GoalContribution } from '../types/goal'
import type { ExpenseCategory, IncomeSource, Transaction } from '../types/transaction'
import { toMonthKey } from './format'
import { isExpenseCategory, isIncomeSource } from './validate'

// 'other' có ở cả chi và thu → giá trị lọc mang theo kind để không nhập nhằng.
// 'saving' = chỉ các lần góp / rút tiết kiệm.
export type CategoryFilter = `expense:${ExpenseCategory}` | `income:${IncomeSource}` | 'saving'

export interface Filters {
  month: string | null // 'yyyy-mm', null = tất cả
  category: CategoryFilter | null
}

const MONTH_KEY = /^\d{4}-\d{2}$/

export function parseFilters(search: string): Filters {
  const params = new URLSearchParams(search)
  const month = params.get('month')
  const category = params.get('category')
  return {
    month: month !== null && MONTH_KEY.test(month) ? month : null,
    category: parseCategory(category),
  }
}

function parseCategory(raw: string | null): CategoryFilter | null {
  if (raw === null) return null
  if (raw === 'saving') return 'saving'
  const [kind, value] = raw.split(':')
  if (kind === 'expense' && isExpenseCategory(value)) return `expense:${value}`
  if (kind === 'income' && isIncomeSource(value)) return `income:${value}`
  return null
}

export function filtersToSearch(filters: Filters): string {
  const params = new URLSearchParams()
  if (filters.month) params.set('month', filters.month)
  if (filters.category) params.set('category', filters.category)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

function matchesCategory(tx: Transaction, filter: CategoryFilter): boolean {
  return tx.kind === 'expense' ? filter === `expense:${tx.category}` : filter === `income:${tx.source}`
}

export function filterTransactions(txs: readonly Transaction[], filters: Filters): Transaction[] {
  return txs.filter(
    (tx) =>
      (filters.month === null || toMonthKey(tx.date) === filters.month) &&
      (filters.category === null || matchesCategory(tx, filters.category)),
  )
}

/** Lần góp / rút tiết kiệm khớp bộ lọc: lọc theo một danh mục thu / chi thì không có lần nào */
export function filterContributions(contributions: readonly GoalContribution[], filters: Filters): GoalContribution[] {
  return contributions.filter(
    (c) =>
      (filters.month === null || toMonthKey(c.date) === filters.month) && (filters.category === null || filters.category === 'saving'),
  )
}

/** Các tháng có giao dịch hoặc lần góp / rút, mới nhất trước */
export function availableMonths(txs: readonly Transaction[], contributions: readonly GoalContribution[] = []): string[] {
  return [...new Set([...txs, ...contributions].map((x) => toMonthKey(x.date)))].toSorted().toReversed()
}
