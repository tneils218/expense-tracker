import type { GoalContribution } from '../types/goal'
import type { ExpenseCategory, Transaction } from '../types/transaction'
import { todayISO, toMonthKey } from './format'

export interface CategoryTotal {
  category: ExpenseCategory
  amount: number
  /** Tỷ lệ trên tổng chi của tháng, 0–100 làm tròn */
  share: number
}

/** Tổng chi theo danh mục trong một tháng, lớn nhất trước. Danh mục không có chi thì bỏ. */
export function expenseByCategory(transactions: readonly Transaction[], month: string): CategoryTotal[] {
  const totals = new Map<ExpenseCategory, number>()
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || toMonthKey(tx.date) !== month) continue
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount)
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0)
  return [...totals]
    .map(([category, amount]) => ({ category, amount, share: sum === 0 ? 0 : Math.round((amount / sum) * 100) }))
    .toSorted((a, b) => b.amount - a.amount)
}

/** n giao dịch mới nhất theo ngày */
export function recentTransactions(transactions: readonly Transaction[], n: number): Transaction[] {
  return transactions.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, n)
}

/** 'yyyy-mm' → "Tháng 12/2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-')
  return `Tháng ${Number(m)}/${y}`
}

/** Cộng/trừ tháng: addMonths('2026-01', -1) → '2025-12' */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y ?? 1970, (m ?? 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y ?? 1970, m ?? 1, 0).getDate()
}

export interface MonthFlow {
  month: string
  income: number
  expense: number
}

/** Thu/chi từng tháng, `count` tháng kết thúc ở `endMonth`, cũ nhất trước. */
export function monthlyCashflow(transactions: readonly Transaction[], endMonth: string, count: number): MonthFlow[] {
  const months = Array.from({ length: count }, (_, i) => addMonths(endMonth, i - count + 1))
  const byMonth = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0 }]))
  for (const tx of transactions) {
    const row = byMonth.get(toMonthKey(tx.date))
    if (!row) continue
    if (tx.kind === 'income') row.income += tx.amount
    else row.expense += tx.amount
  }
  return months.map((m) => byMonth.get(m) ?? { month: m, income: 0, expense: 0 })
}

/**
 * Chi tiêu cộng dồn theo ngày trong tháng: phần tử i là tổng chi từ ngày 1 đến ngày i+1.
 * `uptoDay` cắt mảng (tháng hiện tại chỉ vẽ tới hôm nay, không vẽ tương lai).
 */
export function cumulativeExpense(transactions: readonly Transaction[], month: string, uptoDay?: number): number[] {
  const days = uptoDay ?? daysInMonth(month)
  const daily = new Array<number>(days).fill(0)
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || toMonthKey(tx.date) !== month) continue
    const day = Number(tx.date.slice(8, 10))
    if (day >= 1 && day <= days) daily[day - 1] = (daily[day - 1] ?? 0) + tx.amount
  }
  let sum = 0
  return daily.map((v) => (sum += v))
}

export interface MonthBudget {
  income: number
  expense: number
  /** Để dành vào mục tiêu trong tháng (góp − rút) */
  saved: number
  /** Thu − chi − để dành */
  remaining: number
  /** Tỷ lệ đã chi trên thu, 0–100 (cắt ở 100); null khi chưa có thu */
  spentPercent: number | null
  /** Số ngày còn lại tính cả hôm nay */
  daysLeft: number
  /** Có thể chi mỗi ngày để cuối tháng không âm; null nếu đã âm hoặc chưa có thu */
  dailyAllowance: number | null
}

export function monthBudget(
  transactions: readonly Transaction[],
  today: string = todayISO(),
  contributions: readonly GoalContribution[] = [],
): MonthBudget {
  const month = toMonthKey(today)
  let income = 0
  let expense = 0
  for (const tx of transactions) {
    if (toMonthKey(tx.date) !== month) continue
    if (tx.kind === 'income') income += tx.amount
    else expense += tx.amount
  }
  const saved = contributions.reduce((sum, c) => (toMonthKey(c.date) === month ? sum + c.amount : sum), 0)
  const remaining = income - expense - saved
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1
  return {
    income,
    expense,
    saved,
    remaining,
    spentPercent: income > 0 ? Math.min(100, Math.round((expense / income) * 100)) : null,
    daysLeft,
    dailyAllowance: income > 0 && remaining > 0 ? Math.floor(remaining / daysLeft / 1000) * 1000 : null,
  }
}
