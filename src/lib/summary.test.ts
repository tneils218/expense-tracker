import type { Transaction } from '../types/transaction'
import { summarize } from './summary'

const sample: Transaction[] = [
  { id: '1', kind: 'income', source: 'salary', amount: 20_000_000, date: '2026-12-01' },
  { id: '2', kind: 'expense', category: 'food', amount: 150_000, date: '2026-12-02' },
  { id: '3', kind: 'expense', category: 'transport', amount: 50_000, date: '2026-12-03' },
]

describe('summarize', () => {
  it('tính đúng thu/chi/số dư', () => {
    expect(summarize(sample)).toEqual({ income: 20_000_000, expense: 200_000, saved: 0, balance: 19_800_000 })
  })

  it('để dành (góp − rút) trừ vào số dư, không tính là chi', () => {
    const contributions = [
      { id: 'c1', goalId: 'g1', amount: 5_000_000, date: '2026-12-05' },
      { id: 'c2', goalId: 'g1', amount: -1_000_000, date: '2026-12-06' },
    ]
    expect(summarize(sample, contributions)).toEqual({ income: 20_000_000, expense: 200_000, saved: 4_000_000, balance: 15_800_000 })
  })

  it('trả về 0 với danh sách rỗng', () => {
    expect(summarize([])).toEqual({ income: 0, expense: 0, saved: 0, balance: 0 })
  })
})
