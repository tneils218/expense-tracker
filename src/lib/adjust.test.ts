import type { Transaction } from '../types/transaction'
import { adjustmentFor, adjustmentLabel, effectiveAmount, isAdjusted, parseAdjustForm, settledTransactions, withoutOrphanAdjustments } from './adjust'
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
    expect(adjustmentLabel({ ...adj, amount: -4_000_000 }, payment)).toBe('Hoãn kỳ')
    expect(adjustmentLabel({ ...adj, amount: 4_000_000 }, payment)).toBe('Bỏ hoãn kỳ')
    // Điều chỉnh một phần số tiền của lần tự ghi
    expect(adjustmentLabel({ ...adj, amount: -500_000 }, payment)).toBe('Điều chỉnh')
    expect(adjustmentLabel(adj, food)).toBe('Điều chỉnh')
  })

  it('form: số đúng ≥ 0, khác số hiện tại, không tăng quá số nợ còn lại', () => {
    const form = (fields: Record<string, string>) => {
      const fd = new FormData()
      for (const [k, v] of Object.entries(fields)) fd.set(k, v)
      return fd
    }
    expect(parseAdjustForm(form({ amount: '50000', note: '' }), 500_000)).toEqual({ correct: 50_000 })
    expect(parseAdjustForm(form({ amount: '0', note: 'Không có thật' }), 500_000)).toEqual({ correct: 0, note: 'Không có thật' })
    expect(parseAdjustForm(form({ amount: '' }), 500_000)).toMatch(/Nhập số tiền đúng/)
    expect(parseAdjustForm(form({ amount: '-1' }), 500_000)).toMatch(/Nhập số tiền đúng/)
    expect(parseAdjustForm(form({ amount: '500000' }), 500_000)).toMatch(/không cần điều chỉnh/)
    expect(parseAdjustForm(form({ amount: '7000000' }), 5_000_000, 1_000_000)).toMatch(/tối đa 1\.000\.000/)
    // Lần góp: không giảm quá số dư mục tiêu
    expect(parseAdjustForm(form({ amount: '500000' }), 2_000_000, null, 1_000_000)).toMatch(/giảm được tối đa 1\.000\.000/)
    expect(parseAdjustForm(form({ amount: '1500000' }), 2_000_000, null, 1_000_000)).toEqual({ correct: 1_500_000 })
  })

  it('isAdjusted: đã có dòng điều chỉnh trỏ về giao dịch', () => {
    expect(isAdjusted(food, [food, adj])).toBe(true)
    expect(isAdjusted(food, [food])).toBe(false)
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
