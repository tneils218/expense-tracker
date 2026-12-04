import type { Transaction } from '../types/transaction'
import { filterTransactions, filtersToSearch, parseFilters } from './filter'

const txs: Transaction[] = [
  { id: '1', kind: 'expense', category: 'other', amount: 1, date: '2026-11-30' },
  { id: '2', kind: 'income', source: 'other', amount: 2, date: '2026-12-01' },
  { id: '3', kind: 'expense', category: 'food', amount: 3, date: '2026-12-02' },
]

describe('filter', () => {
  it('lọc theo tháng và danh mục (phân biệt "other" của thu/chi)', () => {
    const ids = (f: Parameters<typeof filterTransactions>[1]) => filterTransactions(txs, f).map((t) => t.id)
    expect(ids({ month: '2026-12', category: null })).toEqual(['2', '3'])
    expect(ids({ month: null, category: 'expense:other' })).toEqual(['1'])
    expect(ids({ month: '2026-12', category: 'income:other' })).toEqual(['2'])
  })

  it('parse URL an toàn và round-trip', () => {
    expect(parseFilters('?month=abc&category=expense:salary')).toEqual({ month: null, category: null })
    const f = { month: '2026-12', category: 'expense:food' } as const
    expect(parseFilters(filtersToSearch(f))).toEqual(f)
  })
})

describe('lọc tiết kiệm', () => {
  it('"saving" chỉ giữ lần góp / rút, lọc danh mục thu chi thì không có lần nào', async () => {
    const { filterContributions, filterTransactions, parseFilters, availableMonths } = await import('./filter')
    const contributions = [
      { id: 'c1', goalId: 'g1', amount: 1, date: '2026-12-02' },
      { id: 'c2', goalId: 'g1', amount: 1, date: '2026-11-02' },
    ]
    const txs = [{ id: 't1', kind: 'expense' as const, category: 'food' as const, amount: 1, date: '2026-10-01' }]
    expect(parseFilters('?category=saving').category).toBe('saving')
    expect(filterContributions(contributions, { month: '2026-12', category: 'saving' }).map((c) => c.id)).toEqual(['c1'])
    expect(filterContributions(contributions, { month: null, category: 'expense:food' })).toEqual([])
    expect(filterTransactions(txs, { month: null, category: 'saving' })).toEqual([])
    expect(availableMonths(txs, contributions)).toEqual(['2026-12', '2026-11', '2026-10'])
  })
})
