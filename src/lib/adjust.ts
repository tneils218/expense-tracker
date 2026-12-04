// Dòng điều chỉnh (adjusts_id): dòng chênh lệch trỏ về giao dịch gốc. App không còn tạo dòng mới loại này
// (sổ giao dịch chỉ ghi nhận), nhưng DB vẫn cho phép nên dữ liệu cũ được tính đúng: số đúng = gốc + điều chỉnh.
import type { Transaction } from '../types/transaction'

/** Số hiện tại của giao dịch gốc: số ban đầu cộng mọi dòng điều chỉnh trỏ về nó */
export function effectiveAmount(original: Transaction, transactions: readonly Transaction[]): number {
  return transactions.reduce((sum, tx) => (tx.adjustsId === original.id ? sum + tx.amount : sum), original.amount)
}

/** Bỏ các dòng điều chỉnh mà giao dịch gốc không còn (giống DB: xóa gốc thì xóa theo dòng điều chỉnh) */
export function withoutOrphanAdjustments(transactions: readonly Transaction[]): Transaction[] {
  const ids = new Set(transactions.map((tx) => tx.id))
  return transactions.filter((tx) => tx.adjustsId === undefined || ids.has(tx.adjustsId))
}
