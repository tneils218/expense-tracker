// Khoản định kỳ: thu/chi tự cộng/trừ vào mỗi tháng.
// Cùng kiểu discriminated union với Transaction — `kind` quyết định có `category` hay `source`.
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

export type Recurring = RecurringExpense | RecurringIncome

/** Dữ liệu form: id, lastPeriod, active do hệ thống quản lý */
export type RecurringInput = DistributiveOmit<Recurring, 'id' | 'lastPeriod' | 'active'>

/** Một lần đến hạn: tháng và ngày cụ thể */
export interface Occurrence {
  period: string // yyyy-mm
  date: string // yyyy-mm-dd
}
