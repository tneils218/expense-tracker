import type { TransactionRow } from '../types/database'
import { occurrenceToInsert, rowToDebt, rowToRecurring, rowToTransaction, transactionToInsert } from './rows'

const row = (over: Partial<TransactionRow>): TransactionRow => ({
  id: 't1',
  user_id: 'u1',
  kind: 'expense',
  category: 'food',
  source: null,
  debt_id: null,
  recurring_id: null,
  period: null,
  adjusts_id: null,
  amount: 150000,
  date: '2026-12-01',
  note: null,
  created_at: '2026-12-01T00:00:00Z',
  ...over,
})

describe('rows ↔ domain', () => {
  it('dòng DB → Transaction: bỏ note null, giữ debtId (kể cả null) cho trả nợ', () => {
    expect(rowToTransaction(row({}))).toEqual({ id: 't1', kind: 'expense', category: 'food', amount: 150000, date: '2026-12-01' })
    expect(rowToTransaction(row({ category: 'debt', debt_id: null, note: 'x' }))).toEqual({
      id: 't1',
      kind: 'expense',
      category: 'debt',
      debtId: null,
      amount: 150000,
      date: '2026-12-01',
      note: 'x',
    })
    expect(rowToTransaction(row({ kind: 'income', category: null, source: 'salary' }))).toMatchObject({ source: 'salary' })
  })

  it('dòng sai dạng → null', () => {
    expect(rowToTransaction(row({ category: 'khong-co' }))).toBeNull()
    expect(rowToTransaction(row({ amount: -1 }))).toBeNull()
  })

  it('domain → insert: điền null cho cột không dùng', () => {
    expect(transactionToInsert({ kind: 'income', source: 'bonus', amount: 1, date: '2026-12-01' })).toEqual({
      kind: 'income',
      source: 'bonus',
      category: null,
      debt_id: null,
      amount: 1,
      date: '2026-12-01',
      note: null,
      recurring_id: null,
      period: null,
      adjusts_id: null,
    })
  })

  it('giao dịch sinh từ khoản định kỳ: giữ recurringId, ghi period để chống trùng', () => {
    expect(rowToTransaction(row({ recurring_id: 'r1', period: '2026-12' }))).toMatchObject({ recurringId: 'r1' })
    const rule = rowToRecurring({
      id: 'r1',
      user_id: 'u1',
      name: 'Lương',
      kind: 'income',
      category: null,
      source: 'salary',
      amount: 20_000_000,
      day_of_month: 31,
      start_month: '2026-12',
      last_period: null,
      active: true,
      note: null,
      debt_id: null,
      goal_id: null,
      created_at: '',
    })
    expect(rule).toEqual({
      id: 'r1',
      name: 'Lương',
      kind: 'income',
      source: 'salary',
      amount: 20_000_000,
      dayOfMonth: 31,
      startMonth: '2026-12',
      lastPeriod: null,
      active: true,
    })
    if (!rule || rule.kind === 'saving') throw new Error('rule null')
    expect(occurrenceToInsert(rule, { period: '2026-12', date: '2026-12-31', amount: 20_000_000 })).toEqual({
      kind: 'income',
      source: 'salary',
      category: null,
      debt_id: null,
      amount: 20_000_000,
      date: '2026-12-31',
      note: 'Lương',
      recurring_id: 'r1',
      period: '2026-12',
      adjusts_id: null,
    })
  })

  it('debt row', () => {
    expect(
      rowToDebt({
        id: 'd1',
        user_id: 'u1',
        direction: 'owe',
        creditor: 'Nam',
        amount: 5,
        start_date: '2026-12-01',
        due_date: null,
        note: null,
        created_at: '',
      }),
    ).toEqual({ id: 'd1', direction: 'owe', creditor: 'Nam', amount: 5, startDate: '2026-12-01' })
  })
})
