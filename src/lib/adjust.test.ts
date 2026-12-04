import type { Transaction } from '../types/transaction'
import { adjustmentFor, adjustmentLabel, effectiveAmount, settledTransactions, withoutOrphanAdjustments } from './adjust'
import { summarize } from './summary'
import { isTransaction } from './validate'

const food: Transaction = { id: 't1', kind: 'expense', category: 'food', amount: 500_000, date: '2026-12-01' }
// Dòng điều chỉnh có sẵn trong DB (app không tạo mới nữa): chênh lệch −450.000 trỏ về t1
const adj: Transaction = { id: 'a1', kind: 'expense', category: 'food', amount: -450_000, date: '2026-12-01', adjustsId: 't1' }

describe('dòng điều chỉnh', () => {
  it('cùng loại / danh mục / khoản nợ và ngày với gốc, không mang recurringId', () => {
    const payment: Transaction = { id: 't2', kind: 'expense', category: 'debt', debtId: 'd1', amount: 4_000_000, date: '2026-12-25', recurringId: 'r1' }
    expect(adjustmentFor(payment, -4_000_000, 'Hoàn lại')).toEqual({
      kind: 'expense',
      category: 'debt',
      debtId: 'd1',
      amount: -4_000_000,
      date: '2026-12-25',
      adjustsId: 't2',
      note: 'Hoàn lại',
    })
    expect(adjustmentLabel({ ...adj, amount: -1 }, payment)).toBe('Hoãn kỳ')
    expect(adjustmentLabel({ ...adj, amount: 1 }, payment)).toBe('Bỏ hoãn kỳ')
    expect(adjustmentLabel(adj, food)).toBe('Điều chỉnh')
  })

  it('settledTransactions: gốc mang số đã điều chỉnh, bỏ dòng điều chỉnh', () => {
    expect(settledTransactions([food, adj])).toEqual([{ ...food, amount: 50_000 }])
  })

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
