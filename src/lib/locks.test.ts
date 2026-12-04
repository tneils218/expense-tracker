import type { Transaction } from '../types/transaction'
import { deleteLockReason } from './locks'

describe('deleteLockReason', () => {
  it('khóa giao dịch còn nguồn; mất nguồn thì xóa được', () => {
    const recurring: Transaction = { id: '1', kind: 'expense', category: 'housing', amount: 1, date: '2026-12-01', recurringId: 'r1' }
    const payment: Transaction = { id: '2', kind: 'expense', category: 'debt', debtId: 'd1', amount: 1, date: '2026-12-01' }
    const collection: Transaction = { id: '3', kind: 'income', source: 'debt', debtId: 'l1', amount: 1, date: '2026-12-01' }
    expect(deleteLockReason(recurring)).toMatch(/khoản định kỳ/)
    expect(deleteLockReason(payment)).toMatch(/khoản nợ/)
    expect(deleteLockReason(collection)).toMatch(/khoản cho vay/)

    // Nguồn đã bị xóa: recurringId mất, debtId = null
    expect(deleteLockReason({ id: '1', kind: 'expense', category: 'housing', amount: 1, date: '2026-12-01' })).toBeNull()
    expect(deleteLockReason({ ...payment, debtId: null })).toBeNull()
    expect(deleteLockReason({ ...collection, debtId: null })).toBeNull()
  })
})
