import type { Transaction } from '../types/transaction'
import { isDebtLinked } from './debt'

/**
 * Lý do giao dịch không được xóa, hoặc null nếu xóa được.
 * Giao dịch sinh từ một nguồn còn tồn tại (khoản định kỳ, khoản nợ / cho vay) là lịch sử của nguồn đó:
 * xóa đi thì tiến độ trả nợ sai, tháng định kỳ bị tạo lại. Khi nguồn bị xóa, DB đặt liên kết về null
 * (on delete set null) → giao dịch thành giao dịch thường và xóa được.
 * Database chặn y như vậy (policy "transactions: xóa khi không còn nguồn").
 */
export function deleteLockReason(tx: Transaction): string | null {
  if (tx.recurringId !== undefined) return 'Tạo từ khoản định kỳ. Muốn xóa giao dịch này, hãy xóa khoản định kỳ trước.'
  if (isDebtLinked(tx) && tx.debtId !== null) {
    return tx.kind === 'income'
      ? 'Là lần thu của một khoản cho vay. Muốn xóa, hãy xóa khoản cho vay trước.'
      : 'Là lần trả của một khoản nợ. Muốn xóa, hãy xóa khoản nợ trước.'
  }
  return null
}
