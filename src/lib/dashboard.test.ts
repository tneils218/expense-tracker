import type { Transaction } from '../types/transaction'
import { expenseByCategory, monthLabel, recentTransactions } from './dashboard'

const txs: Transaction[] = [
  { id: '1', kind: 'expense', category: 'food', amount: 100, date: '2026-12-01' },
  { id: '2', kind: 'expense', category: 'food', amount: 200, date: '2026-12-05' },
  { id: '3', kind: 'expense', category: 'debt', debtId: 'd', amount: 700, date: '2026-12-02' },
  { id: '4', kind: 'expense', category: 'food', amount: 999, date: '2026-11-30' },
  { id: '5', kind: 'income', source: 'salary', amount: 5000, date: '2026-12-01' },
]

describe('dashboard', () => {
  it('gộp chi theo danh mục trong tháng, lớn nhất trước, bỏ thu và tháng khác', () => {
    expect(expenseByCategory(txs, '2026-12')).toEqual([
      { category: 'debt', amount: 700, share: 70 },
      { category: 'food', amount: 300, share: 30 },
    ])
    expect(expenseByCategory(txs, '2025-01')).toEqual([])
  })

  it('giao dịch gần nhất và nhãn tháng', () => {
    expect(recentTransactions(txs, 2).map((t) => t.id)).toEqual(['2', '3'])
    expect(monthLabel('2026-03')).toBe('Tháng 3/2026')
  })
})

describe('dashboard: số liệu cho biểu đồ', () => {
  it('addMonths / daysInMonth qua ranh giới năm', async () => {
    const { addMonths, daysInMonth } = await import('./dashboard')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-11', 2)).toBe('2027-01')
    expect(daysInMonth('2028-02')).toBe(29)
  })

  it('monthlyCashflow: đủ số tháng, tháng không có giao dịch = 0', async () => {
    const { monthlyCashflow } = await import('./dashboard')
    expect(monthlyCashflow(txs, '2026-12', 3)).toEqual([
      { month: '2026-10', income: 0, expense: 0 },
      { month: '2026-11', income: 0, expense: 999 },
      { month: '2026-12', income: 5000, expense: 1000 },
    ])
  })

  it('cumulativeExpense cộng dồn theo ngày, cắt tới hôm nay', async () => {
    const { cumulativeExpense } = await import('./dashboard')
    expect(cumulativeExpense(txs, '2026-12', 5)).toEqual([100, 800, 800, 800, 1000])
  })

  it('monthBudget: còn lại và mức chi mỗi ngày (làm tròn xuống nghìn)', async () => {
    const { monthBudget } = await import('./dashboard')
    expect(monthBudget(txs, '2026-12-04')).toEqual({
      income: 5000,
      expense: 1000,
      saved: 0,
      remaining: 4000,
      spentPercent: 20,
      daysLeft: 28,
      dailyAllowance: 0,
    })
    expect(monthBudget([], '2026-12-04')).toMatchObject({ spentPercent: null, dailyAllowance: null })
    // Góp tiết kiệm trong tháng trừ vào số còn lại; tháng khác không tính
    const contributions = [
      { id: 'c1', goalId: 'g1', amount: 1500, date: '2026-12-02' },
      { id: 'c2', goalId: 'g1', amount: 900, date: '2026-11-30' },
    ]
    expect(monthBudget(txs, '2026-12-04', contributions)).toMatchObject({ saved: 1500, remaining: 2500 })
  })
})
