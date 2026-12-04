// Dòng điều chỉnh (adjusts_id): dòng chênh lệch trỏ về giao dịch gốc, số đúng = gốc + các dòng điều chỉnh.
// Sổ giao dịch chỉ ghi nhận (không sửa / xóa); app chỉ tạo dòng loại này khi hoãn một kỳ định kỳ đã tự ghi
// (dòng hoàn lại) hoặc bỏ hoãn kỳ đó (dòng ghi lại).
import type { Transaction, TransactionInput } from '../types/transaction'

/** Số hiện tại của giao dịch gốc: số ban đầu cộng mọi dòng điều chỉnh trỏ về nó */
export function effectiveAmount(original: Transaction, transactions: readonly Transaction[]): number {
  return transactions.reduce((sum, tx) => (tx.adjustsId === original.id ? sum + tx.amount : sum), original.amount)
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

/** Bỏ các dòng điều chỉnh mà giao dịch gốc không còn (giống DB: xóa gốc thì xóa theo dòng điều chỉnh) */
export function withoutOrphanAdjustments(transactions: readonly Transaction[]): Transaction[] {
  const ids = new Set(transactions.map((tx) => tx.id))
  return transactions.filter((tx) => tx.adjustsId === undefined || ids.has(tx.adjustsId))
}
