// Logic thuần của khoản định kỳ — không gọi mạng, có test.
import type { Occurrence, Recurring, RecurringInput } from '../types/recurring'
import { addMonths, daysInMonth } from './dashboard'
import { toMonthKey } from './format'
import { formText } from './transactionForm'
import { ISO_DATE, isRegularExpenseCategory, isRegularIncomeSource } from './validate'

/** Ngày đến hạn trong tháng; ngày 31 ở tháng 30 ngày → ngày 30, tháng 2 → 28/29. */
export function scheduledDate(period: string, dayOfMonth: number): string {
  const day = Math.min(dayOfMonth, daysInMonth(period))
  return `${period}-${String(day).padStart(2, '0')}`
}

/** Tháng đầu tiên chưa tạo giao dịch: sau lastPeriod, nhưng không trước startMonth. */
function firstPendingPeriod(rule: Recurring): string {
  if (rule.lastPeriod === null) return rule.startMonth
  const next = addMonths(rule.lastPeriod, 1)
  return next > rule.startMonth ? next : rule.startMonth
}

/** Giới hạn số tháng bù một lần (phòng dữ liệu lỗi gây vòng lặp dài) */
const MAX_CATCH_UP = 36

/**
 * Các lần đã đến hạn (ngày ≤ hôm nay) mà chưa tạo giao dịch, cũ trước mới sau.
 * Ví dụ startMonth 2026-10, ngày 5, hôm nay 2026-12-04 → tháng 10, 11 (tháng 12 chưa tới ngày 5).
 */
export function dueOccurrences(rule: Recurring, today: string): Occurrence[] {
  if (!rule.active) return []
  const result: Occurrence[] = []
  const thisMonth = toMonthKey(today)
  for (let period = firstPendingPeriod(rule); period <= thisMonth && result.length < MAX_CATCH_UP; period = addMonths(period, 1)) {
    const date = scheduledDate(period, rule.dayOfMonth)
    if (date > today) break
    result.push({ period, date })
  }
  return result
}

/** Ngày sẽ tạo giao dịch tiếp theo (sau hôm nay); tạm dừng → null. */
export function nextOccurrence(rule: Recurring, today: string): string | null {
  if (!rule.active) return null
  let period = firstPendingPeriod(rule)
  const thisMonth = toMonthKey(today)
  if (period < thisMonth) period = thisMonth
  let date = scheduledDate(period, rule.dayOfMonth)
  if (date <= today) date = scheduledDate(addMonths(period, 1), rule.dayOfMonth)
  return date
}

/**
 * lastPeriod khi bấm "Tiếp tục": coi như đã xử lý đến tháng trước → các tháng tạm dừng
 * không bị tạo bù, tháng này vẫn được tạo nếu đã tới ngày.
 */
export function resumedLastPeriod(rule: Recurring, today: string): string | null {
  const previous = addMonths(toMonthKey(today), -1)
  if (rule.lastPeriod !== null && rule.lastPeriod > previous) return rule.lastPeriod
  // Chưa đến tháng bắt đầu thì không cần dời mốc.
  return previous < rule.startMonth ? rule.lastPeriod : previous
}

export interface RecurringTotals {
  income: number
  expense: number
  /** income − expense */
  net: number
}

/** Tổng thu/chi định kỳ mỗi tháng (chỉ khoản đang chạy). */
export function recurringTotals(rules: readonly Recurring[]): RecurringTotals {
  let income = 0
  let expense = 0
  for (const r of rules) {
    if (!r.active) continue
    if (r.kind === 'income') income += r.amount
    else expense += r.amount
  }
  return { income, expense, net: income - expense }
}

/** Đang chạy trước, trong mỗi nhóm theo ngày trong tháng. */
export function sortRecurring(rules: readonly Recurring[]): Recurring[] {
  return [...rules].sort((a, b) => Number(b.active) - Number(a.active) || a.dayOfMonth - b.dayOfMonth || a.name.localeCompare(b.name, 'vi'))
}

/** Form khoản định kỳ → RecurringInput, hoặc thông báo lỗi. */
export function parseRecurringForm(formData: FormData): RecurringInput | string {
  const kind = formText(formData, 'kind')
  const name = formText(formData, 'name')
  const amount = Number(formText(formData, 'amount'))
  // Form chỉ có một ô "Ngày bắt đầu": ngày → ngày lặp lại hằng tháng, tháng → tháng bắt đầu
  const startDate = formText(formData, 'startDate')
  const note = formText(formData, 'note')

  if (!name) return 'Nhập tên khoản, ví dụ "Lương công ty" hoặc "Tiền nhà"'
  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải lớn hơn 0'
  if (!ISO_DATE.test(startDate)) return 'Ngày bắt đầu không hợp lệ, nhập dạng dd/mm/yyyy'
  const dayOfMonth = Number(startDate.slice(8, 10))
  const startMonth = toMonthKey(startDate)

  const base = { name, amount, dayOfMonth, startMonth, ...(note ? { note } : {}) }
  if (kind === 'expense') {
    const category = formText(formData, 'category')
    if (!isRegularExpenseCategory(category)) return 'Chọn danh mục'
    return { ...base, kind, category }
  }
  if (kind === 'income') {
    const source = formText(formData, 'source')
    if (!isRegularIncomeSource(source)) return 'Chọn nguồn thu'
    return { ...base, kind, source }
  }
  return 'Chọn loại: khoản chi hoặc khoản thu'
}

/**
 * Khoản định kỳ còn đến hạn trong tháng này nhưng chưa tới ngày → chưa có giao dịch,
 * chưa tính vào tổng thu / chi / số dư. Sắp theo ngày.
 */
export function upcomingThisMonth(rules: readonly Recurring[], today: string): { rule: Recurring; date: string }[] {
  const month = toMonthKey(today)
  return rules
    .map((rule) => ({ rule, date: nextOccurrence(rule, today) }))
    .filter((x): x is { rule: Recurring; date: string } => x.date !== null && toMonthKey(x.date) === month)
    .toSorted((a, b) => a.date.localeCompare(b.date))
}
