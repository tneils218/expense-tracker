// Khoản nợ, theo hai chiều:
//  - 'owe'  mình nợ người khác → mỗi lần trả là DebtPayment (khoản chi)
//  - 'lent' người khác nợ mình → mỗi lần thu là DebtCollection (khoản thu)
// Số đã trả / còn lại KHÔNG lưu ở đây mà tính từ các giao dịch có debtId trỏ tới
// — một nguồn sự thật, không lệch nhau.
export const DEBT_DIRECTIONS = ['owe', 'lent'] as const
export type DebtDirection = (typeof DEBT_DIRECTIONS)[number]

export interface Debt {
  id: string
  direction: DebtDirection
  /** Người cho mình vay ('owe') hoặc người mình cho vay ('lent') */
  creditor: string
  amount: number // VND, số tiền gốc, luôn > 0
  startDate: string // ISO yyyy-mm-dd
  dueDate?: string // ISO yyyy-mm-dd, hạn trả
  note?: string
}

export type DebtInput = Omit<Debt, 'id'>
