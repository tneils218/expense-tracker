// Sửa trực tiếp một giao dịch / lần góp / rút: số tiền, ngày, ghi chú.
import { formatVND } from './format'
import { formText } from './transactionForm'
import { ISO_DATE } from './validate'

export interface EntryEdit {
  /** Luôn > 0 (lần góp / rút: độ lớn, dấu giữ theo loại) */
  amount: number
  date: string
  note?: string
}

export interface EditLimits {
  /** Tăng tối đa: số nợ còn lại (lần trả / thu nợ), số dư mục tiêu (lần rút). null = không giới hạn */
  maxIncrease?: number | null
  /** Giảm tối đa: số dư mục tiêu (lần góp, để số dư không âm). null = không giới hạn */
  maxDecrease?: number | null
}

/** Form sửa → số tiền, ngày, ghi chú; hoặc thông báo lỗi. `current`: số đang lưu. */
export function parseEntryEdit(formData: FormData, current: number, { maxIncrease = null, maxDecrease = null }: EditLimits = {}): EntryEdit | string {
  const amount = Number(formText(formData, 'amount'))
  const date = formText(formData, 'date')
  const note = formText(formData, 'note')
  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải lớn hơn 0 (muốn bỏ hẳn thì bấm Xóa)'
  if (maxIncrease !== null && amount - current > maxIncrease) return `Chỉ tăng thêm được tối đa ${formatVND(maxIncrease)}`
  if (maxDecrease !== null && current - amount > maxDecrease) return `Chỉ giảm được tối đa ${formatVND(maxDecrease)} (số dư mục tiêu)`
  if (!ISO_DATE.test(date)) return 'Ngày không hợp lệ'
  return { amount, date, ...(note ? { note } : {}) }
}
