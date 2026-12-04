import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'
import { formatDayHeading } from './format'
import { groupByDay, ledgerItemId, recentEntries } from './ledger'

describe('groupByDay', () => {
  it('nhóm theo ngày, mới nhất trước', () => {
    const txs: Transaction[] = [
      { id: '1', kind: 'expense', category: 'food', amount: 100, date: '2026-12-01' },
      { id: '2', kind: 'income', source: 'salary', amount: 1000, date: '2026-12-03' },
      { id: '3', kind: 'expense', category: 'food', amount: 50, date: '2026-12-03' },
    ]
    expect(groupByDay(txs).map((g) => [g.date, g.items.map(ledgerItemId)])).toEqual([
      ['2026-12-03', ['2', '3']],
      ['2026-12-01', ['1']],
    ])
  })

  it('lần góp / rút tiết kiệm nằm cùng ngày, sau giao dịch', () => {
    const txs: Transaction[] = [{ id: '1', kind: 'income', source: 'salary', amount: 1000, date: '2026-12-03' }]
    const contributions: GoalContribution[] = [
      { id: 'c1', goalId: 'g1', amount: 300, date: '2026-12-03' },
      { id: 'c2', goalId: 'g1', amount: -100, date: '2026-12-02' },
    ]
    expect(groupByDay(txs, contributions).map((g) => [g.date, g.items.map(ledgerItemId)])).toEqual([
      ['2026-12-03', ['1', 'c1']],
      ['2026-12-02', ['c2']],
    ])
  })
})

describe('recentEntries', () => {
  const txs: Transaction[] = [
    { id: 'old', kind: 'expense', category: 'food', amount: 100, date: '2026-11-01' },
    { id: 'new', kind: 'income', source: 'salary', amount: 1000, date: '2026-12-03' },
    { id: 'mid', kind: 'expense', category: 'food', amount: 50, date: '2026-12-02' },
  ]
  const contributions: GoalContribution[] = [{ id: 'c1', goalId: 'g1', amount: 300, date: '2026-12-03' }]

  it('lấy n dòng mới nhất, gộp cả giao dịch và lần góp', () => {
    expect(recentEntries(txs, contributions, 3)).toEqual({
      transactions: [txs[1], txs[2]],
      contributions: [contributions[0]],
    })
    expect(recentEntries(txs, contributions, 1)).toEqual({ transactions: [txs[1]], contributions: [] })
  })

  it('ít hơn n dòng thì lấy hết', () => {
    const all = recentEntries(txs, contributions, 10)
    expect(all.transactions.map((t) => t.id)).toEqual(['new', 'mid', 'old'])
    expect(all.contributions).toHaveLength(1)
  })
})

describe('formatDayHeading', () => {
  it('hôm nay / hôm qua / thứ ngày tháng / khác năm', () => {
    expect(formatDayHeading('2026-12-04', '2026-12-04')).toBe('Hôm nay')
    expect(formatDayHeading('2026-12-03', '2026-12-04')).toBe('Hôm qua')
    expect(formatDayHeading('2026-12-01', '2026-12-04')).toBe('Thứ Ba, 1 tháng 12')
    expect(formatDayHeading('2025-12-31', '2026-01-01')).toBe('Hôm qua')
    expect(formatDayHeading('2025-06-01', '2026-01-01')).toMatch(/2025/)
  })
})
