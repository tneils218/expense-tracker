import type { Debt } from '../types/debt'
import type { Transaction } from '../types/transaction'
import { debtProgress, parseDebtForm, parseNewDebtFields, parsePaymentForm, sortDebts, summarizeDebts } from './debt'
import { isTransaction } from './validate'

const bank: Debt = { id: 'd1', direction: 'owe', creditor: 'Ngân hàng', amount: 1_000_000, startDate: '2026-10-01', dueDate: '2026-11-30' }
const friend: Debt = { id: 'd2', direction: 'owe', creditor: 'Nam', amount: 300_000, startDate: '2026-11-01' }

const txs: Transaction[] = [
  { id: 't1', kind: 'expense', category: 'debt', debtId: 'd1', amount: 400_000, date: '2026-11-01' },
  { id: 't2', kind: 'expense', category: 'debt', debtId: 'd2', amount: 300_000, date: '2026-11-15' },
  { id: 't3', kind: 'expense', category: 'food', amount: 999, date: '2026-11-15' },
]

const form = (entries: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe('debtProgress', () => {
  it('tính đã trả / còn lại / quá hạn từ các giao dịch trả nợ', () => {
    expect(debtProgress(bank, txs, '2026-12-04')).toEqual({
      paid: 400_000,
      remaining: 600_000,
      percent: 40,
      isPaidOff: false,
      isOverdue: true,
      daysToDue: -4,
      paymentCount: 1,
    })
    expect(debtProgress(friend, txs, '2026-12-04')).toMatchObject({ remaining: 0, isPaidOff: true, isOverdue: false })
  })

  it('tổng hợp và sắp xếp: chưa trả xong lên trước', () => {
    expect(summarizeDebts([bank, friend], txs, '2026-12-04')).toEqual({ total: 1_300_000, paid: 700_000, remaining: 600_000 })
    expect(sortDebts([friend, bank], txs, '2026-12-04').map((d) => d.id)).toEqual(['d1', 'd2'])
  })
})

describe('parseDebtForm', () => {
  it('bỏ qua field tùy chọn rỗng, chặn hạn trả trước ngày vay', () => {
    expect(parseDebtForm(form({ direction: 'owe', creditor: 'Nam', amount: '500000', startDate: '2026-12-01', dueDate: '', note: '' }))).toEqual({
      direction: 'owe',
      creditor: 'Nam',
      amount: 500_000,
      startDate: '2026-12-01',
    })
    expect(parseDebtForm(form({ direction: 'owe', creditor: 'Nam', amount: '1', startDate: '2026-12-01', dueDate: '2026-11-01' }))).toBe(
      'Hạn trả phải sau ngày vay',
    )
  })
})

describe('parsePaymentForm', () => {
  it('không cho trả vượt số còn lại; "Trả hết" lấy đúng số còn lại', () => {
    expect(parsePaymentForm(form({ amount: '700000', date: '2026-12-04' }), bank, 600_000)).toMatch(/vượt quá/)
    expect(parsePaymentForm(form({ amount: '', payAll: '1', date: '2026-12-04' }), bank, 600_000)).toEqual({
      kind: 'expense',
      category: 'debt',
      debtId: 'd1',
      amount: 600_000,
      date: '2026-12-04',
    })
  })
})

describe('cho vay (người khác nợ mình)', () => {
  const loan: Debt = { id: 'l1', direction: 'lent', creditor: 'Hùng', amount: 2_000_000, startDate: '2026-11-01' }

  it('thu nợ là khoản thu source "debt"; tiến độ tính từ các lần thu', () => {
    expect(parsePaymentForm(form({ amount: '500000', date: '2026-12-04' }), loan, 2_000_000)).toEqual({
      kind: 'income',
      source: 'debt',
      debtId: 'l1',
      amount: 500_000,
      date: '2026-12-04',
    })
    const collected: Transaction[] = [{ id: 'c1', kind: 'income', source: 'debt', debtId: 'l1', amount: 500_000, date: '2026-12-04' }]
    expect(debtProgress(loan, collected, '2026-12-04')).toMatchObject({ paid: 500_000, remaining: 1_500_000, percent: 25 })
    // Trả nợ của khoản khác không ảnh hưởng
    expect(debtProgress(loan, txs, '2026-12-04')).toMatchObject({ paid: 0 })
  })

  it('thông báo lỗi dùng chữ "thu" / "cho vay"', () => {
    expect(parsePaymentForm(form({ amount: '0', date: '2026-12-04' }), loan, 1)).toBe('Số tiền thu phải lớn hơn 0')
    expect(parseDebtForm(form({ direction: 'lent', creditor: '', amount: '1', startDate: '2026-12-01' }))).toBe('Nhập tên người vay')
    expect(parseDebtForm(form({ direction: 'lent', creditor: 'Hùng', amount: '100', startDate: '2026-12-01' }), 500)).toMatch(
      /không được nhỏ hơn số đã thu/,
    )
  })
})

describe('isTransaction với trả nợ', () => {
  it('trả nợ phải có debtId', () => {
    expect(isTransaction(txs[0])).toBe(true)
    expect(isTransaction({ id: 'x', kind: 'expense', category: 'debt', amount: 1, date: '2026-12-01' })).toBe(false)
    expect(isTransaction({ id: 'x', kind: 'income', source: 'debt', amount: 1, date: '2026-12-01' })).toBe(false)
    expect(isTransaction({ id: 'x', kind: 'income', source: 'debt', debtId: 'l1', amount: 1, date: '2026-12-01' })).toBe(true)
  })
})

describe('parseNewDebtFields (tạo khoản nợ ngay trong form định kỳ)', () => {
  const form = (fields: Record<string, string>) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(fields)) fd.set(k, v)
    return fd
  }
  it('đọc các ô debt*, theo chiều được truyền vào', () => {
    expect(parseNewDebtFields(form({ debtPerson: 'Nam', debtAmount: '5000000', debtStart: '2026-12-01', debtDue: '' }), 'lent')).toEqual({
      direction: 'lent',
      creditor: 'Nam',
      amount: 5_000_000,
      startDate: '2026-12-01',
    })
  })
  it('lỗi giống form nợ', () => {
    expect(parseNewDebtFields(form({ debtPerson: '', debtAmount: '1', debtStart: '2026-12-01' }), 'owe')).toBe('Nhập tên người hoặc nơi cho vay')
    expect(parseNewDebtFields(form({ debtPerson: 'Nam', debtAmount: '0', debtStart: '2026-12-01' }), 'lent')).toBe('Số tiền cho vay phải lớn hơn 0')
  })
})
