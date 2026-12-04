// Discriminated union: trường `kind` quyết định các trường còn lại.
// TS sẽ tự thu hẹp kiểu khi bạn check `tx.kind === 'expense'`.

export const EXPENSE_CATEGORIES = ['food', 'transport', 'housing', 'shopping', 'health', 'debt', 'other'] as const
export const INCOME_SOURCES = ['salary', 'bonus', 'investment', 'debt', 'other'] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
/** Danh mục chi thường — 'debt' chỉ được tạo từ phần quản lý nợ vì cần kèm debtId */
export type RegularExpenseCategory = Exclude<ExpenseCategory, 'debt'>
export const REGULAR_EXPENSE_CATEGORIES = EXPENSE_CATEGORIES.filter(
  (c): c is RegularExpenseCategory => c !== 'debt',
)
export type IncomeSource = (typeof INCOME_SOURCES)[number]
/** Nguồn thu thường — 'debt' (thu nợ) chỉ tạo từ phần cho vay vì cần kèm debtId */
export type RegularIncomeSource = Exclude<IncomeSource, 'debt'>
export const REGULAR_INCOME_SOURCES = INCOME_SOURCES.filter((s): s is RegularIncomeSource => s !== 'debt')

interface BaseTransaction {
  id: string
  /** VND. Giao dịch gốc luôn > 0; dòng điều chỉnh là phần chênh lệch, khác 0, có thể âm */
  amount: number
  date: string // ISO yyyy-mm-dd
  note?: string
  /** Có khi giao dịch được tạo tự động từ một khoản định kỳ */
  recurringId?: string
  /**
   * Có = dòng điều chỉnh của giao dịch gốc này (giao dịch không sửa / xóa được, nhập sai thì ghi điều chỉnh).
   * Cùng loại / danh mục / khoản nợ với giao dịch gốc nên mọi phép cộng tổng tự đúng.
   */
  adjustsId?: string
}

export interface RegularExpense extends BaseTransaction {
  kind: 'expense'
  category: RegularExpenseCategory
}

/** Một lần trả nợ: là khoản chi (giảm số dư) và trỏ tới khoản nợ nó trả. */
export interface DebtPayment extends BaseTransaction {
  kind: 'expense'
  category: 'debt'
  /** null khi khoản nợ đã bị xóa — lần trả vẫn giữ vì là tiền đã chi thật */
  debtId: string | null
}

// Union lồng nhau: `kind` phân thu/chi, trong chi thì `category` phân trả nợ/chi thường.
export type Expense = RegularExpense | DebtPayment

export interface RegularIncome extends BaseTransaction {
  kind: 'income'
  source: RegularIncomeSource
}

/** Một lần thu nợ (người khác trả mình): là khoản thu, trỏ tới khoản cho vay. */
export interface DebtCollection extends BaseTransaction {
  kind: 'income'
  source: 'debt'
  /** null khi khoản cho vay đã bị xóa */
  debtId: string | null
}

export type Income = RegularIncome | DebtCollection

export type Transaction = Expense | Income
/** Giao dịch gắn với một khoản nợ: trả nợ (chi) hoặc thu nợ (thu) */
export type DebtLinked = DebtPayment | DebtCollection

// Dữ liệu form: chưa có id. Distributive Omit để giữ nguyên union.
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
export type TransactionInput = DistributiveOmit<Transaction, 'id'>
export type DebtPaymentInput = Omit<DebtPayment, 'id'>
export type DebtCollectionInput = Omit<DebtCollection, 'id'>
export type DebtLinkedInput = DebtPaymentInput | DebtCollectionInput
