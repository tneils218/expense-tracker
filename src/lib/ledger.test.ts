import type { Transaction } from '../types/transaction'
import { formatDayHeading } from './format'
import { groupByDay } from './ledger'

describe('groupByDay', () => {
  it('nhóm theo ngày, mới nhất trước, tính thu − chi', () => {
    const txs: Transaction[] = [
      { id: '1', kind: 'expense', category: 'food', amount: 100, date: '2026-12-01' },
      { id: '2', kind: 'income', source: 'salary', amount: 1000, date: '2026-12-03' },
      { id: '3', kind: 'expense', category: 'food', amount: 50, date: '2026-12-03' },
    ]
    expect(groupByDay(txs).map((g) => [g.date, g.items.map((t) => t.id), g.net])).toEqual([
      ['2026-12-03', ['2', '3'], 950],
      ['2026-12-01', ['1'], -100],
    ])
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
