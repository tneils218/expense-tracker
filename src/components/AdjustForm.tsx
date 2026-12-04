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
  /** Số hiện tại (gốc + dòng điều chỉnh nếu có) */
  current: number
  /** Lần trả / thu nợ: tăng tối đa bao nhiêu (số nợ còn lại); null = không giới hạn */
  maxIncrease: number | null
  /** false = đã điều chỉnh một lần, không điều chỉnh lại được (chỉ còn xóa) */
  canAdjust: boolean
  /** Ghi dòng điều chỉnh; trả về thông báo lỗi hoặc null */
  onSubmit: (input: TransactionInput) => Promise<string | null>
  /** Xóa hẳn giao dịch (nhập nhầm cả giao dịch); trả về thông báo lỗi hoặc null */
  onDelete: () => Promise<string | null>
}

/**
 * Sửa sai một giao dịch nhập tay:
 * - Điều chỉnh (một lần): nhập số đúng, app ghi thêm một dòng chênh lệch, giao dịch gốc giữ nguyên.
 * - Xóa: nhập nhầm cả giao dịch. Nhập số đúng = 0 cũng là xóa (không để lại dòng "còn 0 ₫").
 */
export function AdjustForm({ original, label, current, maxIncrease, canAdjust, onSubmit, onDelete }: Props) {
  const amountId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const fail = (message: string): FormState => ({ status: 'error', message, amount: formText(formData, 'amount'), note: formText(formData, 'note') })
    if (formText(formData, 'intent') === 'delete') {
      const error = await onDelete()
      return error ? fail(error) : { status: 'idle' }
    }
    const values = parseAdjustForm(formData, current, maxIncrease)
    if (typeof values === 'string') return fail(values)
    const error = values.correct === 0 ? await onDelete() : await onSubmit(adjustmentFor(original, values.correct - current, values.note))
    return error ? fail(error) : { status: 'idle' }
  }, { status: 'idle' })
  const error = state.status === 'error' ? state : null

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-gray-50 p-3 text-sm">
        <dt className="text-gray-500">Giao dịch</dt>
        <dd className="font-medium">
          {label}, ngày {formatDate(original.date)}
        </dd>
        <dt className="text-gray-500">{canAdjust ? 'Số hiện tại' : 'Số sau điều chỉnh'}</dt>
        <dd className="font-medium tabular-nums">{formatVND(current)}</dd>
      </dl>

      {canAdjust ? (
        <>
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
              App ghi thêm một dòng điều chỉnh bằng phần chênh lệch, giao dịch gốc giữ nguyên. Mỗi giao dịch chỉ điều chỉnh
              được một lần. Nhập 0 nếu giao dịch này không có thật: app xóa hẳn giao dịch.
            </p>
          </div>

          <label className="block">
            <span className="text-sm text-gray-600">Lý do</span>
            <input name="note" placeholder="Không bắt buộc, ví dụ: nhập thừa số 0" defaultValue={error?.note ?? ''} className={fieldClass} />
          </label>
        </>
      ) : (
        <p className="text-sm text-gray-600">
          Giao dịch này đã điều chỉnh một lần, không điều chỉnh lại được. Nhập nhầm cả giao dịch thì xóa hẳn (xóa luôn dòng
          điều chỉnh của nó).
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-expense">
          {error.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        {canAdjust && (
          <button
            type="submit"
            name="intent"
            value="adjust"
            disabled={isPending}
            className={`rounded bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
          >
            {isPending ? 'Đang lưu…' : 'Ghi điều chỉnh'}
          </button>
        )}
        <button
          type="submit"
          name="intent"
          value="delete"
          disabled={isPending}
          className={`rounded border border-expense/40 px-4 py-2 font-medium text-expense hover:bg-expense/10 disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          Xóa giao dịch
        </button>
      </div>
    </form>
  )
}
