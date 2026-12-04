import type { Debt, DebtDirection, DebtInput } from '../types/debt'
import type { DebtLinked, DebtLinkedInput, Transaction } from '../types/transaction'
import { formatVND } from './format'
import { formText } from './transactionForm'
import { ISO_DATE } from './validate'

/** Giao dịch trả nợ (chi 'debt') hoặc thu nợ (thu 'debt') */
export function isDebtLinked(tx: Transaction): tx is DebtLinked {
  return tx.kind === 'expense' ? tx.category === 'debt' : tx.source === 'debt'
}

/** Lọc theo chiều: trang Nợ có hai tab, tổng quan tách "còn phải trả" và "người khác còn nợ" */
export function debtsOf(debts: readonly Debt[], direction: DebtDirection): Debt[] {
  return debts.filter((d) => d.direction === direction)
}

export interface DebtProgress {
  paid: number
  remaining: number
  /** 0–100, làm tròn */
  percent: number
  isPaidOff: boolean
  /** Quá hạn và chưa trả xong */
  isOverdue: boolean
  /** Số ngày tới hạn (âm = đã quá hạn); null nếu không có hạn hoặc đã trả xong */
  daysToDue: number | null
  paymentCount: number
}

export function debtProgress(debt: Debt, transactions: readonly Transaction[], today: string): DebtProgress {
  // Khoản 'owe' được trả bằng khoản chi, khoản 'lent' được thu bằng khoản thu — cả hai trỏ debtId tới khoản nợ
  const payments = transactions.filter((tx): tx is DebtLinked => isDebtLinked(tx) && tx.debtId === debt.id)
  const paid = payments.reduce((sum, p) => sum + p.amount, 0)
  const remaining = Math.max(0, debt.amount - paid)
  const isPaidOff = remaining === 0
  return {
    paid,
    remaining,
    percent: Math.min(100, Math.round((paid / debt.amount) * 100)),
    isPaidOff,
    // So sánh chuỗi ISO yyyy-mm-dd đúng thứ tự thời gian.
    isOverdue: !isPaidOff && debt.dueDate !== undefined && debt.dueDate < today,
    daysToDue: isPaidOff || debt.dueDate === undefined ? null : daysBetween(today, debt.dueDate),
    paymentCount: payments.length,
  }
}

export interface DebtTotals {
  total: number
  paid: number
  remaining: number
}

export function summarizeDebts(debts: readonly Debt[], transactions: readonly Transaction[], today: string): DebtTotals {
  return debts.reduce<DebtTotals>(
    (acc, debt) => {
      const p = debtProgress(debt, transactions, today)
      return { total: acc.total + debt.amount, paid: acc.paid + p.paid, remaining: acc.remaining + p.remaining }
    },
    { total: 0, paid: 0, remaining: 0 },
  )
}

/** Chưa trả xong lên trước; trong nhóm đó hạn gần nhất trước (không có hạn xuống cuối). */
export function sortDebts(debts: readonly Debt[], transactions: readonly Transaction[], today: string): Debt[] {
  const rank = (d: Debt) => (debtProgress(d, transactions, today).isPaidOff ? 1 : 0)
  return debts.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
      a.startDate.localeCompare(b.startDate),
  )
}

/**
 * Form khoản nợ → DebtInput, hoặc thông báo lỗi. Chiều (mình nợ / cho vay) nằm ở input ẩn `direction`.
 * `paid`: số đã trả / đã thu (khi sửa) — số tiền mới không được nhỏ hơn.
 */
export function parseDebtForm(formData: FormData, paid = 0): DebtInput | string {
  const direction = formText(formData, 'direction')
  const creditor = formText(formData, 'creditor')
  const amount = Number(formText(formData, 'amount'))
  const startDate = formText(formData, 'startDate')
  const dueDate = formText(formData, 'dueDate')
  const note = formText(formData, 'note')

  if (direction !== 'owe' && direction !== 'lent') return 'Loại khoản nợ không hợp lệ'
  const lent = direction === 'lent'
  if (!creditor) return lent ? 'Nhập tên người vay' : 'Nhập tên người hoặc nơi cho vay'
  if (!Number.isFinite(amount) || amount <= 0) return lent ? 'Số tiền cho vay phải lớn hơn 0' : 'Số tiền nợ phải lớn hơn 0'
  if (amount < paid) {
    return lent
      ? `Số tiền cho vay không được nhỏ hơn số đã thu (${formatVND(paid)})`
      : `Số tiền nợ không được nhỏ hơn số đã trả (${formatVND(paid)})`
  }
  if (!ISO_DATE.test(startDate)) return lent ? 'Ngày cho vay không hợp lệ' : 'Ngày vay không hợp lệ'
  if (dueDate && !ISO_DATE.test(dueDate)) return 'Hạn trả không hợp lệ'
  if (dueDate && dueDate < startDate) return lent ? 'Hạn trả phải sau ngày cho vay' : 'Hạn trả phải sau ngày vay'

  return { direction, creditor, amount, startDate, ...(dueDate ? { dueDate } : {}), ...(note ? { note } : {}) }
}

/**
 * Form trả nợ (khoản 'owe' → khoản chi) / thu nợ (khoản 'lent' → khoản thu), hoặc thông báo lỗi.
 * Nút "Trả hết" / "Thu hết" gửi `payAll=1` (name/value của nút submit có trong FormData) → đúng số còn lại.
 */
export function parsePaymentForm(formData: FormData, debt: Debt, remaining: number): DebtLinkedInput | string {
  const lent = debt.direction === 'lent'
  const verb = lent ? 'thu' : 'trả'
  if (remaining <= 0) return lent ? 'Khoản cho vay này đã thu đủ' : 'Khoản nợ này đã trả xong'
  const payAll = formText(formData, 'payAll') === '1'
  const amount = payAll ? remaining : Number(formText(formData, 'amount'))
  const date = formText(formData, 'date')

  if (!Number.isFinite(amount) || amount <= 0) return `Số tiền ${verb} phải lớn hơn 0`
  if (amount > remaining) return `Số tiền ${verb} vượt quá số nợ còn lại (${formatVND(remaining)})`
  if (!ISO_DATE.test(date)) return `Ngày ${verb} không hợp lệ`

  const base = { debtId: debt.id, amount, date }
  return lent ? { ...base, kind: 'income', source: 'debt' } : { ...base, kind: 'expense', category: 'debt' }
}

/** Số ngày từ a tới b (yyyy-mm-dd), tính theo ngày lịch */
export function daysBetween(a: string, b: string): number {
  const toUtc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000)
}

/** Một lựa chọn trong ô "Khoản nợ" của form định kỳ */
export interface DebtOption {
  id: string
  /** Tên người / nơi — dùng đặt tên khoản định kỳ ("Trả nợ VPBank") */
  name: string
  direction: DebtDirection
  /** "Nam (còn 3.000.000 ₫)" / "Nam (đã trả xong)" */
  label: string
}

export function debtOptions(debts: readonly Debt[], transactions: readonly Transaction[], today: string): DebtOption[] {
  return sortDebts(debts, transactions, today).map((debt) => {
    const { remaining } = debtProgress(debt, transactions, today)
    const status = remaining > 0 ? `còn ${formatVND(remaining)}` : debt.direction === 'lent' ? 'đã thu đủ' : 'đã trả xong'
    return { id: debt.id, name: debt.creditor, direction: debt.direction, label: `${debt.creditor} (${status})` }
  })
}

/** Giá trị của lựa chọn "Tạo khoản … mới" trong ô chọn khoản nợ (form định kỳ trả / thu nợ) */
export const NEW_DEBT = 'new'

/**
 * Khoản nợ / cho vay tạo ngay trong form định kỳ: các ô debtPerson / debtAmount / debtStart / debtDue.
 * Dùng lại kiểm tra của form nợ để thông báo lỗi giống hệt trang Nợ.
 */
export function parseNewDebtFields(formData: FormData, direction: DebtDirection): DebtInput | string {
  const debt = new FormData()
  debt.set('direction', direction)
  debt.set('creditor', formText(formData, 'debtPerson'))
  debt.set('amount', formText(formData, 'debtAmount'))
  debt.set('startDate', formText(formData, 'debtStart'))
  debt.set('dueDate', formText(formData, 'debtDue'))
  return parseDebtForm(debt)
}
