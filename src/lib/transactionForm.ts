import { ISO_DATE, isRegularExpenseCategory, isRegularIncomeSource } from './validate'
import type { DebtLinked, DebtLinkedInput, TransactionInput } from '../types/transaction'

export function formText(formData: FormData, name: string): string {
  const v = formData.get(name)
  return typeof v === 'string' ? v.trim() : ''
}

/** Parse + validate FormData thành TransactionInput, hoặc trả về thông báo lỗi. */
export function parseTransactionForm(formData: FormData): TransactionInput | string {
  const amount = Number(formText(formData, 'amount'))
  const date = formText(formData, 'date')
  const note = formText(formData, 'note')
  const kind = formText(formData, 'kind')

  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải lớn hơn 0'
  if (!ISO_DATE.test(date)) return 'Ngày không hợp lệ'

  // exactOptionalPropertyTypes: không được gán note: undefined → chỉ thêm khi có giá trị.
  const base = { amount, date, ...(note ? { note } : {}) }

  if (kind === 'expense') {
    const category = formText(formData, 'category')
    // Form thường không tạo được 'debt' (thiếu debtId) — trả nợ đi qua phần Nợ.
    return isRegularExpenseCategory(category) ? { ...base, kind, category } : 'Chọn danh mục chi'
  }
  if (kind === 'income') {
    const source = formText(formData, 'source')
    // Thu nợ đi qua phần cho vay (cần debtId), không chọn được ở form thường.
    return isRegularIncomeSource(source) ? { ...base, kind, source } : 'Chọn nguồn thu'
  }
  return 'Loại giao dịch không hợp lệ'
}

/** Sửa một lần trả / thu nợ: chỉ đổi số tiền, ngày, ghi chú; vẫn trỏ tới khoản nợ cũ, giữ nguyên thu/chi. */
export function parsePaymentEditForm(formData: FormData, original: DebtLinked): DebtLinkedInput | string {
  const amount = Number(formText(formData, 'amount'))
  const date = formText(formData, 'date')
  const note = formText(formData, 'note')
  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải lớn hơn 0'
  if (!ISO_DATE.test(date)) return 'Ngày không hợp lệ'
  const base = { debtId: original.debtId, amount, date, ...(note ? { note } : {}) }
  return original.kind === 'income' ? { ...base, kind: 'income', source: 'debt' } : { ...base, kind: 'expense', category: 'debt' }
}
