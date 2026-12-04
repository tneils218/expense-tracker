import type { Transaction } from '../types/transaction'
import { isDebtLinked } from './debt'

/**
 * Lý do giao dịch không được xóa, hoặc null nếu xóa được.
 * Giao dịch sinh từ một nguồn (khoản định kỳ, khoản nợ / cho vay) là lịch sử của nguồn đó:
 * xóa lẻ thì tiến độ trả nợ sai, tháng định kỳ bị tạo lại. Xóa nguồn thì DB xóa luôn các giao dịch
 * này (on delete cascade). Dòng cũ có liên kết null (trước khi đổi sang cascade) vẫn xóa được.
 * Database chặn y như vậy (policy "transactions: xóa khi không còn nguồn").
 */
export function deleteLockReason(tx: Transaction): string | null {
  if (tx.recurringId !== undefined) return 'Tạo từ khoản định kỳ. Xóa khoản định kỳ sẽ xóa luôn các giao dịch của nó.'
  if (isDebtLinked(tx) && tx.debtId !== null) {
    return tx.kind === 'income'
      ? 'Là lần thu của một khoản cho vay. Xóa khoản cho vay sẽ xóa luôn các lần thu.'
      : 'Là lần trả của một khoản nợ. Xóa khoản nợ sẽ xóa luôn các lần trả.'
  }
  return null
}
