import { useActionState, useId } from 'react'
import { adjustmentFor, parseAdjustForm } from '../lib/adjust'
import { formatDate, formatVND } from '../lib/format'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { Transaction, TransactionInput } from '../types/transaction'
import { AmountInput } from './AmountInput'

type FormState = { status: 'idle' } | { status: 'error'; message: string; amount: string; note: string }

interface Props {
  original: Transaction
  /** Tên hiển thị của giao dịch ("Ăn uống", "Trả nợ Nam") */
  label: string
  /** Số hiện tại (gốc + các lần điều chỉnh trước) */
  current: number
  /** Lần trả / thu nợ: tăng tối đa bao nhiêu (số nợ còn lại); null = không giới hạn */
  maxIncrease: number | null
  /** Ghi dòng điều chỉnh; trả về thông báo lỗi hoặc null */
  onSubmit: (input: TransactionInput) => Promise<string | null>
}

/**
 * Điều chỉnh một giao dịch: nhập số đúng, app ghi thêm một dòng chênh lệch (giao dịch gốc giữ nguyên).
 * Số đúng = 0 nghĩa là giao dịch không có thật.
 */
export function AdjustForm({ original, label, current, maxIncrease, onSubmit }: Props) {
  const amountId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const values = parseAdjustForm(formData, current, maxIncrease)
    const error = typeof values === 'string' ? values : await onSubmit(adjustmentFor(original, values.correct - current, values.note))
    return error ? { status: 'error', message: error, amount: formText(formData, 'amount'), note: formText(formData, 'note') } : { status: 'idle' }
  }, { status: 'idle' })
  const error = state.status === 'error' ? state : null

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-gray-50 p-3 text-sm">
        <dt className="text-gray-500">Giao dịch</dt>
        <dd className="font-medium">
          {label}, ngày {formatDate(original.date)}
        </dd>
        <dt className="text-gray-500">Số hiện tại</dt>
        <dd className="font-medium tabular-nums">{formatVND(current)}</dd>
      </dl>

      <div>
        <label htmlFor={amountId} className="text-sm text-gray-600">
          Số tiền đúng (VND)
        </label>
        <AmountInput
          id={amountId}
          name="amount"
          min={0}
          step={1000}
          defaultValue={error?.amount ?? String(current)}
          aria-describedby={`${amountId}-hint`}
          className={fieldClass}
        />
        <p id={`${amountId}-hint`} className="mt-1 text-xs text-gray-500">
          App ghi thêm một dòng điều chỉnh bằng phần chênh lệch, giao dịch gốc giữ nguyên. Nhập 0 nếu giao dịch này không có thật.
        </p>
      </div>

      <label className="block">
        <span className="text-sm text-gray-600">Lý do</span>
        <input name="note" placeholder="Không bắt buộc, ví dụ: nhập thừa số 0" defaultValue={error?.note ?? ''} className={fieldClass} />
      </label>

      {error && (
        <p role="alert" className="text-sm text-expense">
          {error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className={`w-full rounded bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 sm:w-auto ${colorTransition} ${focusRing}`}
      >
        {isPending ? 'Đang lưu…' : 'Ghi điều chỉnh'}
      </button>
    </form>
  )
}
