// Khoản định kỳ: thu/chi tự cộng/trừ vào mỗi tháng.
// Cùng kiểu discriminated union với Transaction — `kind` quyết định có `category` hay `source`;
// riêng 'saving' góp vào mục tiêu tiết kiệm (`goalId`).
import type { DebtInput } from './debt'
import type { SavingsGoalInput } from './goal'
import type { DistributiveOmit, RegularExpenseCategory, RegularIncomeSource } from './transaction'

interface BaseRecurring {
  id: string
  /** Tên hiển thị, cũng là ghi chú của giao dịch được tạo ("Lương công ty", "Tiền nhà") */
  name: string
  amount: number // VND, > 0
  /** 1–31; tháng ngắn hơn thì lấy ngày cuối tháng */
  dayOfMonth: number
  /** Tháng bắt đầu, 'yyyy-mm' */
  startMonth: string
  /** Tháng gần nhất đã tạo giao dịch, 'yyyy-mm'; null = chưa tạo lần nào */
  lastPeriod: string | null
  /** false = tạm dừng, không tạo giao dịch */
  active: boolean
  note?: string
}

export interface RecurringExpense extends BaseRecurring {
  kind: 'expense'
  category: RegularExpenseCategory
}

export interface RecurringIncome extends BaseRecurring {
  kind: 'income'
  source: RegularIncomeSource
}

/** Trả nợ hằng tháng: mỗi lần là một khoản chi 'debt' trỏ tới khoản nợ (mình nợ) */
export interface RecurringDebtPayment extends BaseRecurring {
  kind: 'expense'
  category: 'debt'
  debtId: string
}

/** Thu nợ hằng tháng: mỗi lần là một khoản thu 'debt' trỏ tới khoản cho vay */
export interface RecurringDebtCollection extends BaseRecurring {
  kind: 'income'
  source: 'debt'
  debtId: string
}

export type RecurringDebt = RecurringDebtPayment | RecurringDebtCollection

/** Tiết kiệm hằng tháng: mỗi lần là một lần góp vào mục tiêu (không phải giao dịch thu / chi) */
export interface RecurringSaving extends BaseRecurring {
  kind: 'saving'
  goalId: string
}

export type Recurring = RecurringExpense | RecurringIncome | RecurringDebt | RecurringSaving

/** Dữ liệu form: id, lastPeriod, active do hệ thống quản lý */
export type RecurringInput = DistributiveOmit<Recurring, 'id' | 'lastPeriod' | 'active'>

/** Một lần đến hạn: tháng và ngày cụ thể */
export interface Occurrence {
  period: string // yyyy-mm
  date: string // yyyy-mm-dd
}

/** Lần đến hạn kèm số tiền thật sẽ ghi (khoản trả nợ không vượt số còn lại) */
export interface PlannedOccurrence extends Occurrence {
  amount: number
}

/**
 * Mục tiêu / khoản nợ tạo mới ngay trong form định kỳ ("+ Tạo … mới"):
 * App tạo nó trước, rồi trỏ khoản định kỳ tới nó.
 */
export type NewTarget = { kind: 'goal'; input: SavingsGoalInput } | { kind: 'debt'; input: DebtInput }

/**
 * Thao tác hoãn trên lịch của khoản định kỳ:
 * - skip / unskip: hoãn kỳ chưa tới (app bỏ qua kỳ đó) / bỏ hoãn kỳ hoãn gần nhất
 * - reverse / restore: hoãn kỳ đã tự ghi (ghi dòng hoàn lại) / bỏ hoãn kỳ đó (ghi lại)
 */
export type SkipAction = 'skip' | 'unskip' | 'reverse' | 'restore'

/** Một lần app đã tự ghi từ khoản định kỳ (giao dịch hoặc lần góp) */
export interface RecurringRecord {
  id: string
  date: string
  /** Độ lớn, > 0 */
  amount: number
}
