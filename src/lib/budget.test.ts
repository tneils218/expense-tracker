import type { Budget } from '../types/budget'
import type { Transaction } from '../types/transaction'
import { budgetRows, budgetStatus, budgetTotals, parseBudgetForm } from './budget'

const tx = (over: Partial<Transaction> & Pick<Transaction, 'amount'>): Transaction =>
  ({ id: crypto.randomUUID(), kind: 'expense', category: 'food', date: '2026-12-02', ...over }) as Transaction
// `as` an toàn trong test: override chỉ đổi field chung hoặc category hợp lệ.

describe('budgetStatus', () => {
  it('ổn dưới 80%, sắp hết từ 80% tới đúng hạn mức, vượt khi lớn hơn', () => {
    expect(budgetStatus(500, 1000)).toEqual({ limit: 1000, spent: 500, remaining: 500, percent: 50, level: 'ok' })
    expect(budgetStatus(800, 1000).level).toBe('warning')
    expect(budgetStatus(1000, 1000).level).toBe('warning')
    expect(budgetStatus(1200, 1000)).toMatchObject({ remaining: -200, percent: 120, level: 'over' })
  })
})

describe('budgetRows', () => {
  const budgets: Budget[] = [
    { id: 'b1', category: 'food', amount: 1_000_000 },
    { id: 'b2', category: 'transport', amount: 500_000 },
  ]
  const txs = [
    tx({ amount: 400_000 }),
    tx({ amount: 300_000, category: 'transport' }),
    tx({ amount: 300_000, category: 'transport' }), // đi lại vượt
    tx({ amount: 900_000, category: 'shopping' }), // chưa đặt hạn mức
    tx({ amount: 5_000_000, category: 'food', date: '2026-11-30' }), // tháng khác
    { id: 'p', kind: 'expense', category: 'debt', debtId: 'd', amount: 9_000_000, date: '2026-12-02' } satisfies Transaction, // trả nợ không tính
    { id: 'i', kind: 'income', source: 'salary', amount: 20_000_000, date: '2026-12-01' } satisfies Transaction,
  ]

  it('tính theo tháng, bỏ trả nợ và khoản thu; vượt lên đầu, chưa đặt xuống cuối', () => {
    const rows = budgetRows(budgets, txs, '2026-12')
    expect(rows.map((r) => r.category)).toEqual(['transport', 'food', 'shopping', 'housing', 'health', 'other'])
    expect(rows[0]).toMatchObject({ spent: 600_000, status: { level: 'over', remaining: -100_000 } })
    expect(rows[1]).toMatchObject({ spent: 400_000, status: { level: 'ok', percent: 40 } })
    expect(rows[2]).toMatchObject({ budget: null, spent: 900_000, status: null })
  })

  it('tổng chỉ gồm danh mục có hạn mức; chưa đặt gì → null', () => {
    expect(budgetTotals(budgetRows(budgets, txs, '2026-12'))).toMatchObject({ limit: 1_500_000, spent: 1_000_000, level: 'ok' })
    expect(budgetTotals(budgetRows([], txs, '2026-12'))).toBeNull()
  })
})

describe('parseBudgetForm', () => {
  it('số dương → số; còn lại báo lỗi', () => {
    const fd = (amount: string) => {
      const f = new FormData()
      f.set('amount', amount)
      return f
    }
    expect(parseBudgetForm(fd('4000000'))).toBe(4_000_000)
    expect(parseBudgetForm(fd('0'))).toBe('Hạn mức phải lớn hơn 0')
    expect(parseBudgetForm(fd(''))).toBe('Hạn mức phải lớn hơn 0')
  })
})
