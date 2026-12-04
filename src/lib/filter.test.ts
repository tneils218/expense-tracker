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
