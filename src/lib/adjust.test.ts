import type { Transaction } from '../types/transaction'
import { effectiveAmount, withoutOrphanAdjustments } from './adjust'
import { summarize } from './summary'
import { isTransaction } from './validate'

const food: Transaction = { id: 't1', kind: 'expense', category: 'food', amount: 500_000, date: '2026-12-01' }
// Dòng điều chỉnh có sẵn trong DB (app không tạo mới nữa): chênh lệch −450.000 trỏ về t1
const adj: Transaction = { id: 'a1', kind: 'expense', category: 'food', amount: -450_000, date: '2026-12-01', adjustsId: 't1' }

describe('dòng điều chỉnh cũ', () => {
  it('số hiện tại = gốc + các dòng điều chỉnh; tổng chi tự đúng', () => {
    const txs = [food, adj]
    expect(effectiveAmount(food, txs)).toBe(50_000)
    expect(summarize(txs).expense).toBe(50_000)
    // Dòng điều chỉnh âm vẫn hợp lệ; giao dịch gốc âm thì không
    expect(isTransaction(adj)).toBe(true)
    expect(isTransaction({ ...food, amount: -1 })).toBe(false)
  })

  it('xóa gốc thì bỏ luôn dòng điều chỉnh của nó', () => {
    expect(withoutOrphanAdjustments([adj])).toEqual([])
    expect(withoutOrphanAdjustments([food, adj])).toHaveLength(2)
  })
})
