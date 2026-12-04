// Dòng điều chỉnh (adjusts_id): dòng chênh lệch trỏ về giao dịch gốc, số đúng = gốc + các dòng điều chỉnh.
// Giao dịch không sửa được. Nhập tay sai → Điều chỉnh MỘT lần (ghi dòng chênh lệch) hoặc xóa hẳn (nhập nhầm cả
// giao dịch, số đúng = 0); lần tự ghi của khoản định kỳ → hoãn / bỏ hoãn ở trang Định kỳ (dòng hoàn lại / ghi lại).
import type { Transaction, TransactionInput } from '../types/transaction'
import { formatVND } from './format'
import { formText } from './transactionForm'

/** Số hiện tại của giao dịch gốc: số ban đầu cộng mọi dòng điều chỉnh trỏ về nó */
export function effectiveAmount(original: Transaction, transactions: readonly Transaction[]): number {
  return transactions.reduce((sum, tx) => (tx.adjustsId === original.id ? sum + tx.amount : sum), original.amount)
}

/** Đã có dòng điều chỉnh trỏ về giao dịch này */
export function isAdjusted(original: Transaction, transactions: readonly Transaction[]): boolean {
  return transactions.some((tx) => tx.adjustsId === original.id)
}


/** Giao dịch gốc với số đã tính các dòng điều chỉnh (bỏ chính các dòng điều chỉnh) — để xem kỳ nào đã hoàn lại */
export function settledTransactions(transactions: readonly Transaction[]): Transaction[] {
  return transactions.filter((tx) => tx.adjustsId === undefined).map((tx) => ({ ...tx, amount: effectiveAmount(tx, transactions) }))
}

/**
 * Dòng điều chỉnh `delta` cho giao dịch gốc: cùng loại / danh mục / khoản nợ, cùng ngày với gốc (để số liệu
 * tháng đó đúng). Không mang recurringId (không phải lần ghi định kỳ, không chiếm chỗ chống ghi trùng).
 */
export function adjustmentFor(original: Transaction, delta: number, note?: string): TransactionInput {
  const base = { amount: delta, date: original.date, adjustsId: original.id, ...(note ? { note } : {}) }
  if (original.kind === 'income') {
    return original.source === 'debt'
      ? { ...base, kind: 'income', source: 'debt', debtId: original.debtId }
      : { ...base, kind: 'income', source: original.source }
  }
  return original.category === 'debt'
    ? { ...base, kind: 'expense', category: 'debt', debtId: original.debtId }
    : { ...base, kind: 'expense', category: original.category }
}

/**
 * Tên của dòng điều chỉnh: trên lần tự ghi của khoản định kỳ thì là hoãn (hoàn lại, số âm) / bỏ hoãn (ghi lại);
 * còn lại là "Điều chỉnh".
 */
export function adjustmentLabel(tx: Transaction, original: Transaction | undefined): string {
  if (original?.recurringId === undefined) return 'Điều chỉnh'
  return tx.amount < 0 ? 'Hoãn kỳ' : 'Bỏ hoãn kỳ'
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
