// Logic thuần của khoản định kỳ — không gọi mạng, có test.
import type { Debt } from '../types/debt'
import type { Occurrence, PlannedOccurrence, Recurring, RecurringDebt, RecurringInput } from '../types/recurring'
import type { GoalContribution, SavingsGoal } from '../types/goal'
import type { DistributiveOmit, Transaction } from '../types/transaction'
import { addMonths, daysInMonth } from './dashboard'
import { debtProgress } from './debt'
import { goalSaved } from './goals'
import { toMonthKey } from './format'
import { CATEGORY_LABELS, SOURCE_LABELS } from './labels'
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

/** Tháng của lần ghi tiếp theo (sau hôm nay, đã tính các kỳ hoãn); tạm dừng → null. */
export function nextPeriod(rule: Recurring, today: string): string | null {
  if (!rule.active) return null
  let period = firstPendingPeriod(rule)
  const thisMonth = toMonthKey(today)
  if (period < thisMonth) period = thisMonth
  return scheduledDate(period, rule.dayOfMonth) <= today ? addMonths(period, 1) : period
}

/** Ngày sẽ tạo giao dịch tiếp theo (sau hôm nay); tạm dừng → null. */
export function nextOccurrence(rule: Recurring, today: string): string | null {
  const period = nextPeriod(rule, today)
  return period === null ? null : scheduledDate(period, rule.dayOfMonth)
}

/**
 * Hoãn kỳ tới: coi kỳ đó như đã xử lý (lastPeriod = tháng đó) → app không ghi, lịch dời sang tháng sau.
 * Bấm nhiều lần thì hoãn tiếp các kỳ sau. null nếu khoản đang tạm dừng.
 */
export function skippedLastPeriod(rule: Recurring, today: string): string | null {
  return nextPeriod(rule, today)
}

/** Bỏ hoãn kỳ hoãn gần nhất: lùi lastPeriod một tháng (không lùi quá tháng bắt đầu). */
export function unskippedLastPeriod(rule: Recurring): string | null {
  if (rule.lastPeriod === null) return null
  const previous = addMonths(rule.lastPeriod, -1)
  return previous < rule.startMonth ? null : previous
}

/**
 * Các kỳ đang hoãn (ngày dự kiến, cũ → mới): kỳ đã đánh dấu xử lý nhưng chưa tới ngày và chưa có lần ghi nào.
 * App chỉ ghi khi đã tới ngày, nên lastPeriod ở tương lai chỉ có thể là do hoãn.
 * `records`: giao dịch / lần góp đã ghi (để không nhầm khi đổi ngày lặp lại sau khi đã ghi tháng này).
 */
export function skippedDates(rule: Recurring, records: readonly { recurringId?: string; date: string }[], today: string): string[] {
  if (rule.lastPeriod === null) return []
  const recorded = new Set(records.filter((r) => r.recurringId === rule.id).map((r) => toMonthKey(r.date)))
  const result: string[] = []
  for (let period = rule.lastPeriod; period >= rule.startMonth; period = addMonths(period, -1)) {
    const date = scheduledDate(period, rule.dayOfMonth)
    if (date <= today || recorded.has(period)) break
    result.unshift(date)
  }
  return result
}

export interface PayoffEstimate {
  /** Số lần ghi nữa là đủ */
  count: number
  /** Ngày của lần ghi cuối */
  date: string
}

/**
 * Dự kiến trả xong / thu đủ / đạt mục tiêu theo lịch hiện tại (đã tính các kỳ hoãn).
 * `remaining`: từ ruleRemaining / tiến độ khoản nợ, mục tiêu. null nếu tạm dừng, khoản thường hoặc đã đủ.
 */
export function payoffEstimate(rule: Recurring, remaining: number | null, today: string): PayoffEstimate | null {
  if (remaining === null || remaining <= 0) return null
  const first = nextPeriod(rule, today)
  if (first === null) return null
  const count = Math.ceil(remaining / rule.amount)
  return { count, date: scheduledDate(addMonths(first, count - 1), rule.dayOfMonth) }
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
  /** Tự góp vào mục tiêu tiết kiệm — không phải chi tiêu nhưng không còn để tiêu */
  saving: number
  /** income − expense − saving */
  net: number
}

/** Tổng thu/chi định kỳ mỗi tháng (chỉ khoản đang chạy). */
export function recurringTotals(rules: readonly Recurring[]): RecurringTotals {
  let income = 0
  let expense = 0
  let saving = 0
  for (const r of rules) {
    if (!r.active) continue
    if (r.kind === 'income') income += r.amount
    else if (r.kind === 'saving') saving += r.amount
    else expense += r.amount
  }
  return { income, expense, saving, net: income - expense - saving }
}

/** Đang chạy trước, trong mỗi nhóm theo ngày trong tháng. */
export function sortRecurring(rules: readonly Recurring[]): Recurring[] {
  return [...rules].sort((a, b) => Number(b.active) - Number(a.active) || a.dayOfMonth - b.dayOfMonth || a.name.localeCompare(b.name, 'vi'))
}

/** Tên để tự đặt tên khoản: id → tên khoản nợ / mục tiêu */
export interface RecurringNames {
  debts?: ReadonlyMap<string, string>
  goals?: ReadonlyMap<string, string>
}

/** Phần "loại" của khoản định kỳ: thu / chi / tiết kiệm + danh mục / nguồn / khoản nợ / mục tiêu */
export type RecurringShape = DistributiveOmit<RecurringInput, 'name' | 'amount' | 'dayOfMonth' | 'startMonth' | 'note'>

/**
 * Tên tự đặt theo lựa chọn: "Nhà ở", "Lương", "Trả nợ VPBank", tên mục tiêu.
 * null khi chọn "Khác" — người dùng phải tự gõ tên.
 */
export function recurringAutoName(shape: RecurringShape, names: RecurringNames = {}): string | null {
  switch (shape.kind) {
    case 'saving':
      return names.goals?.get(shape.goalId) ?? null
    case 'expense': {
      if (shape.category === 'debt') {
        const debt = names.debts?.get(shape.debtId)
        return debt ? `${CATEGORY_LABELS.debt} ${debt}` : CATEGORY_LABELS.debt
      }
      return shape.category === 'other' ? null : CATEGORY_LABELS[shape.category]
    }
    case 'income': {
      if (shape.source === 'debt') {
        const debt = names.debts?.get(shape.debtId)
        return debt ? `${SOURCE_LABELS.debt} ${debt}` : SOURCE_LABELS.debt
      }
      return shape.source === 'other' ? null : SOURCE_LABELS[shape.source]
    }
    default: {
      const unreachable: never = shape
      return unreachable
    }
  }
}

function parseShape(formData: FormData, names: RecurringNames): RecurringShape | string {
  const kind = formText(formData, 'kind')
  // "Trả nợ" / "Thu nợ" cần thêm ô chọn khoản nợ (name="debtId"), tiết kiệm cần ô chọn mục tiêu
  const debtId = formText(formData, 'debtId')
  if (kind === 'saving') {
    const goalId = formText(formData, 'goalId')
    const known = names.goals ? names.goals.has(goalId) : goalId !== ''
    return known ? { kind, goalId } : 'Chọn mục tiêu tiết kiệm'
  }
  if (kind === 'expense') {
    const category = formText(formData, 'category')
    if (category === 'debt') return debtId ? { kind, category, debtId } : 'Chọn khoản nợ cần trả'
    return isRegularExpenseCategory(category) ? { kind, category } : 'Chọn danh mục'
  }
  if (kind === 'income') {
    const source = formText(formData, 'source')
    if (source === 'debt') return debtId ? { kind, source, debtId } : 'Chọn khoản cho vay cần thu'
    return isRegularIncomeSource(source) ? { kind, source } : 'Chọn nguồn thu'
  }
  return 'Chọn loại: khoản chi, khoản thu hoặc tiết kiệm'
}

/**
 * Form khoản định kỳ → RecurringInput, hoặc thông báo lỗi.
 * Tên khoản: chữ người dùng gõ (ô tên chỉ hiện khi chọn "Khác" hoặc khoản cũ đã có tên riêng),
 * không có thì lấy theo lựa chọn (recurringAutoName).
 */
export function parseRecurringForm(formData: FormData, names: RecurringNames = {}): RecurringInput | string {
  const shape = parseShape(formData, names)
  if (typeof shape === 'string') return shape
  const name = formText(formData, 'name') || recurringAutoName(shape, names)
  const amount = Number(formText(formData, 'amount'))
  // Form chỉ có một ô "Ngày bắt đầu": ngày → ngày lặp lại hằng tháng, tháng → tháng bắt đầu
  const startDate = formText(formData, 'startDate')
  const note = formText(formData, 'note')

  if (!name) return 'Nhập tên khoản, ví dụ "Internet" hoặc "Học phí"'
  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải lớn hơn 0'
  if (!ISO_DATE.test(startDate)) return 'Ngày bắt đầu không hợp lệ, nhập dạng dd/mm/yyyy'

  return {
    ...shape,
    name,
    amount,
    dayOfMonth: Number(startDate.slice(8, 10)),
    startMonth: toMonthKey(startDate),
    ...(note ? { note } : {}),
  }
}

/**
 * Khoản định kỳ còn đến hạn trong tháng này nhưng chưa tới ngày → chưa có giao dịch,
 * chưa tính vào tổng thu / chi / số dư. Sắp theo ngày.
 */
export function upcomingThisMonth(rules: readonly Recurring[], today: string): { rule: Recurring; date: string }[] {
  const month = toMonthKey(today)
  const result: { rule: Recurring; date: string }[] = []
  for (const rule of rules) {
    // Tiết kiệm không phải thu / chi → không ảnh hưởng tổng, không cần nhắc
    if (rule.kind === 'saving') continue
    const date = nextOccurrence(rule, today)
    if (date !== null && toMonthKey(date) === month) result.push({ rule, date })
  }
  return result.toSorted((a, b) => a.date.localeCompare(b.date))
}

/** Khoản định kỳ trả nợ (chi 'debt') hoặc thu nợ (thu 'debt') */
export function isRecurringDebt(rule: Recurring | RecurringInput): rule is RecurringDebt {
  if (rule.kind === 'expense') return rule.category === 'debt'
  return rule.kind === 'income' && rule.source === 'debt'
}

/** Dữ liệu cần để biết khoản định kỳ còn được ghi bao nhiêu */
export interface RemainingContext {
  debts: readonly Debt[]
  transactions: readonly Transaction[]
  goals: readonly SavingsGoal[]
  contributions: readonly GoalContribution[]
}

/**
 * Số còn được ghi của khoản định kỳ có giới hạn: còn phải trả / thu của khoản nợ,
 * hoặc còn thiếu của mục tiêu tiết kiệm. null = khoản thường, không giới hạn.
 * Khoản nợ / mục tiêu không còn (đã xóa) → 0: không tạo gì nữa.
 */
export function ruleRemaining(rule: Recurring, ctx: RemainingContext, today: string): number | null {
  if (rule.kind === 'saving') {
    const goal = ctx.goals.find((g) => g.id === rule.goalId)
    return goal ? Math.max(0, goal.target - goalSaved(goal, ctx.contributions)) : 0
  }
  if (!isRecurringDebt(rule)) return null
  const debt = ctx.debts.find((d) => d.id === rule.debtId)
  return debt ? debtProgress(debt, ctx.transactions, today).remaining : 0
}

export interface RecurringPlan {
  /** Các lần sẽ ghi, kèm số tiền thật */
  occurrences: PlannedOccurrence[]
  /** lastPeriod mới: tháng đến hạn cuối cùng (kể cả tháng bỏ qua vì đã trả đủ) */
  lastPeriod: string | null
  /** Khoản nợ đã trả / thu đủ → nên tạm dừng khoản định kỳ */
  settled: boolean
}

/**
 * Lập các lần ghi cho khoản định kỳ tới hôm nay.
 * `remaining` (từ ruleRemaining): khoản trả nợ / tiết kiệm không ghi vượt số còn lại — lần cuối có thể nhỏ hơn
 * số định kỳ, các tháng sau đó bỏ qua. null = khoản thường, ghi đúng số định kỳ mỗi tháng.
 */
export function planOccurrences(rule: Recurring, today: string, remaining: number | null): RecurringPlan {
  const due = dueOccurrences(rule, today)
  const lastPeriod = due.at(-1)?.period ?? rule.lastPeriod
  if (remaining === null) {
    return { occurrences: due.map((occ) => ({ ...occ, amount: rule.amount })), lastPeriod, settled: false }
  }
  const occurrences: PlannedOccurrence[] = []
  let left = remaining
  for (const occ of due) {
    if (left <= 0) break
    const amount = Math.min(rule.amount, left)
    occurrences.push({ ...occ, amount })
    left -= amount
  }
  return { occurrences, lastPeriod, settled: left <= 0 }
}

/**
 * Kỳ gần nhất đã đến hạn (lastPeriod) của khoản tự ghi thu / chi / trả / thu nợ, còn hoãn được: quên bấm hoãn trước
 * ngày đến hạn thì vẫn hoãn được tới trước ngày đến hạn kỳ sau. Hoãn = xóa lần tự ghi của kỳ đó (lastPeriod đã qua
 * kỳ đó nên app không ghi lại); bỏ hoãn = ghi lại.
 */
export interface RecordedSkip {
  period: string
  /** Ngày ghi theo lịch của kỳ đó */
  date: string
  /** Lần tự ghi của kỳ đó; không có = đã hoãn (đã xóa) */
  tx?: Transaction
  /** Số sẽ xóa khi hoãn / ghi lại khi bỏ hoãn */
  amount: number
  /** true = đã hoãn → chỉ còn bỏ hoãn */
  skipped: boolean
  /** Ngày đến hạn kỳ sau: từ ngày này kỳ được chốt */
  until: string
}

/**
 * `remaining`: số nợ còn lại (null = khoản thường). Bỏ hoãn không ghi vượt số nợ còn lại.
 * Tiết kiệm định kỳ không dùng cách này (lần góp sửa / xóa trực tiếp).
 */
export function recordedSkip(rule: Recurring, transactions: readonly Transaction[], remaining: number | null, today: string): RecordedSkip | null {
  const period = rule.lastPeriod
  if (rule.kind === 'saving' || period === null || period < rule.startMonth) return null
  const date = scheduledDate(period, rule.dayOfMonth)
  const until = scheduledDate(addMonths(period, 1), rule.dayOfMonth)
  // Kỳ chưa tới (đã hoãn trước) dùng nút hoãn kỳ tới; tới ngày đến hạn kỳ sau thì chốt
  if (date > today || today >= until) return null
  const tx = transactions.find((t) => t.recurringId === rule.id && toMonthKey(t.date) === period)
  if (tx) return { period, date, tx, amount: tx.amount, skipped: false, until }
  // Không có lần ghi của kỳ đã đến hạn = đã hoãn (đã xóa). Đã trả đủ nên không ghi → không có gì để bỏ hoãn.
  const amount = remaining === null ? rule.amount : Math.min(rule.amount, remaining)
  return amount > 0 ? { period, date, amount, skipped: true, until } : null
}

/** Khoản định kỳ kèm lịch đã tính sẵn để hiển thị: lần tới, các kỳ đang hoãn, dự kiến xong */
export interface AutoPlan {
  rule: Recurring
  next: string | null
  skipped: string[]
  /** Kỳ đã tự ghi còn hoãn được (hoặc đã hoãn, còn bỏ hoãn được) */
  recorded: RecordedSkip | null
  estimate: PayoffEstimate | null
  timeline: PlanTimeline
}

/** Sổ để tính lịch: giao dịch (khoản thu / chi / nợ) và lần góp (tiết kiệm) */
export interface PlanLedger {
  transactions?: readonly Transaction[]
  contributions?: readonly GoalContribution[]
}

export function autoPlanOf(rule: Recurring, remaining: number | null, ledger: PlanLedger, today: string): AutoPlan {
  const transactions = ledger.transactions ?? []
  const records = rule.kind === 'saving' ? (ledger.contributions ?? []) : transactions
  return {
    rule,
    next: nextOccurrence(rule, today),
    skipped: skippedDates(rule, records, today),
    recorded: recordedSkip(rule, transactions, remaining, today),
    estimate: payoffEstimate(rule, remaining, today),
    timeline: planTimeline(rule, remaining, records, today),
  }
}

/** "Dự kiến … " theo loại: trả nợ → trả xong, thu nợ → thu đủ, tiết kiệm → đạt mục tiêu */
export function payoffLabel(rule: Recurring): string {
  if (rule.kind === 'saving') return 'Dự kiến đạt mục tiêu'
  return rule.kind === 'income' ? 'Dự kiến thu đủ' : 'Dự kiến trả xong'
}

export type TimelineState = 'done' | 'skipped' | 'next' | 'planned' | 'final'

export interface TimelineItem {
  period: string
  /** Ngày ghi theo lịch của kỳ đó */
  date: string
  state: TimelineState
  /** Số sẽ ghi (kỳ sắp tới; kỳ cuối có thể nhỏ hơn số định kỳ) hoặc đã ghi (kỳ đã xong) */
  amount: number
}

export interface PlanTimeline {
  items: TimelineItem[]
  /** Số kỳ sắp tới bị lược giữa kỳ cuối hiển thị và kỳ xong (hiện thành "…") */
  hidden: number
}

/**
 * Dải lịch theo tháng cho khoản tự trả / thu / góp: tối đa `recent` kỳ đã ghi gần nhất, các kỳ đang hoãn,
 * rồi các kỳ sắp tới. Có `remaining` thì kỳ cuối là "xong"; dài quá `upcoming` kỳ thì lược bớt ở giữa.
 */
export function planTimeline(
  rule: Recurring,
  remaining: number | null,
  records: readonly { recurringId?: string; date: string; amount: number }[],
  today: string,
  { recent = 2, upcoming = 5 }: { recent?: number; upcoming?: number } = {},
): PlanTimeline {
  const items: TimelineItem[] = []

  const doneByPeriod = new Map<string, number>()
  for (const r of records) {
    if (r.recurringId !== rule.id) continue
    const period = toMonthKey(r.date)
    doneByPeriod.set(period, (doneByPeriod.get(period) ?? 0) + r.amount)
  }
  for (const period of [...doneByPeriod.keys()].sort().slice(-recent)) {
    items.push({ period, date: scheduledDate(period, rule.dayOfMonth), state: 'done', amount: doneByPeriod.get(period) ?? 0 })
  }
  // Kỳ gần nhất đã đến hạn mà không có lần ghi (đã xóa = hoãn sau ngày đến hạn) → hiện là hoãn,
  // trong thời gian còn bỏ hoãn được (tới trước ngày đến hạn kỳ sau), giống recordedSkip
  const last = rule.lastPeriod
  if (last !== null && last >= rule.startMonth && !doneByPeriod.has(last) && (remaining === null || remaining > 0)) {
    const date = scheduledDate(last, rule.dayOfMonth)
    if (date <= today && today < scheduledDate(addMonths(last, 1), rule.dayOfMonth)) items.push({ period: last, date, state: 'skipped', amount: 0 })
  }

  for (const date of skippedDates(rule, records, today)) {
    items.push({ period: toMonthKey(date), date, state: 'skipped', amount: 0 })
  }

  const first = nextPeriod(rule, today)
  if (first === null || (remaining !== null && remaining <= 0)) return { items, hidden: 0 }

  // Số tiền từng kỳ sắp tới: khoản thường mỗi kỳ đúng số định kỳ; có `remaining` thì kỳ cuối lấy phần còn lại
  const total = remaining === null ? upcoming : Math.ceil(remaining / rule.amount)
  const amountAt = (i: number) => (remaining === null ? rule.amount : Math.min(rule.amount, remaining - i * rule.amount))
  const upcomingItem = (i: number): TimelineItem => {
    const period = addMonths(first, i)
    const isFinal = remaining !== null && i === total - 1
    return { period, date: scheduledDate(period, rule.dayOfMonth), state: isFinal ? 'final' : i === 0 ? 'next' : 'planned', amount: amountAt(i) }
  }

  if (total <= upcoming) {
    for (let i = 0; i < total; i++) items.push(upcomingItem(i))
    return { items, hidden: 0 }
  }
  // Dài: hiện (upcoming − 1) kỳ đầu, "…", rồi kỳ xong
  for (let i = 0; i < upcoming - 1; i++) items.push(upcomingItem(i))
  if (remaining === null) return { items, hidden: 0 }
  items.push(upcomingItem(total - 1))
  return { items, hidden: total - upcoming }
}
