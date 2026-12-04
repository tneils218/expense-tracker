// Điều chỉnh giao dịch: giao dịch không sửa / xóa được, nhập sai thì ghi thêm một dòng điều chỉnh
// trỏ về giao dịch gốc với phần chênh lệch. Số đúng = số gốc + các dòng điều chỉnh.
import type { Transaction, TransactionInput } from '../types/transaction'
import { formatVND } from './format'
import { formText } from './transactionForm'

/** Số hiện tại của giao dịch gốc: số ban đầu cộng mọi dòng điều chỉnh trỏ về nó */
export function effectiveAmount(original: Transaction, transactions: readonly Transaction[]): number {
  return transactions.reduce((sum, tx) => (tx.adjustsId === original.id ? sum + tx.amount : sum), original.amount)
}

/**
 * Dòng điều chỉnh để giao dịch gốc thành `correct`: cùng loại / danh mục / khoản nợ, cùng ngày với gốc
 * (để số liệu tháng đó đúng), số tiền = phần chênh lệch. Không mang recurringId (không phải lần ghi định kỳ).
 */
export function adjustmentFor(original: Transaction, current: number, correct: number, note?: string): TransactionInput {
  const base = { amount: correct - current, date: original.date, adjustsId: original.id, ...(note ? { note } : {}) }
  if (original.kind === 'income') {
    return original.source === 'debt'
      ? { ...base, kind: 'income', source: 'debt', debtId: original.debtId }
      : { ...base, kind: 'income', source: original.source }
  }
  return original.category === 'debt'
    ? { ...base, kind: 'expense', category: 'debt', debtId: original.debtId }
    : { ...base, kind: 'expense', category: original.category }
}

export interface AdjustValues {
  correct: number
  note?: string
}

/**
 * Form điều chỉnh → số đúng + lý do, hoặc thông báo lỗi.
 * `maxIncrease`: lần trả / thu nợ không được tăng quá số nợ còn lại; null = không giới hạn.
 */
export function parseAdjustForm(formData: FormData, current: number, maxIncrease: number | null = null): AdjustValues | string {
  const raw = formText(formData, 'amount')
  const correct = Number(raw)
  const note = formText(formData, 'note')
  if (raw === '' || !Number.isFinite(correct) || correct < 0) return 'Nhập số tiền đúng, từ 0 trở lên (0 = hủy giao dịch này)'
  if (correct === current) return 'Số tiền đúng đang bằng số hiện tại, không cần điều chỉnh'
  if (maxIncrease !== null && correct - current > maxIncrease) {
    return `Chỉ tăng thêm được tối đa ${formatVND(maxIncrease)} (số nợ còn lại)`
  }
  return { correct, ...(note ? { note } : {}) }
}

/** Bỏ các dòng điều chỉnh mà giao dịch gốc không còn (giống DB: xóa gốc thì xóa theo dòng điều chỉnh) */
export function withoutOrphanAdjustments(transactions: readonly Transaction[]): Transaction[] {
  const ids = new Set(transactions.map((tx) => tx.id))
  return transactions.filter((tx) => tx.adjustsId === undefined || ids.has(tx.adjustsId))
}
