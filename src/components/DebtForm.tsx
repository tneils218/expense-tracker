import { useActionState, useId } from 'react'
import { parseDebtForm } from '../lib/debt'
import { todayISO } from '../lib/format'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import { DEBT_COPY } from '../lib/labels'
import type { Debt, DebtDirection, DebtInput } from '../types/debt'
import { AmountInput } from './AmountInput'
import { DatePicker } from './DatePicker'

interface RawFields {
  creditor: string
  amount: string
  startDate: string
  dueDate: string
  note: string
}

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; fields: RawFields }

interface Props {
  /** Lưu khoản nợ; trả về thông báo lỗi hoặc null */
  onSubmit: (input: DebtInput) => Promise<string | null>
  /** Có = chế độ sửa: điền sẵn giá trị, nút "Lưu thay đổi" */
  initial?: Debt
  /** Số đã trả / đã thu — khi sửa, số tiền không được nhỏ hơn */
  paid?: number
  /** Chiều của khoản mới (khi sửa lấy theo `initial`) */
  direction?: DebtDirection
}

export function DebtForm({ onSubmit, initial, paid = 0, direction = 'owe' }: Props) {
  const dir = initial?.direction ?? direction
  const copy = DEBT_COPY[dir]
  const amountId = useId()
  const startId = useId()
  const dueId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const result = parseDebtForm(formData, paid)
    const error = typeof result === 'string' ? result : await onSubmit(result)
    if (error) {
      const get = (name: keyof RawFields) => formText(formData, name)
      return {
        status: 'error',
        message: error,
        fields: {
          creditor: get('creditor'),
          amount: get('amount'),
          startDate: get('startDate'),
          dueDate: get('dueDate'),
          note: get('note'),
        },
      }
    }
    return { status: 'success' }
  }, { status: 'idle' })

  const fields: RawFields | null =
    state.status === 'error'
      ? state.fields
      : initial
        ? {
            creditor: initial.creditor,
            amount: String(initial.amount),
            startDate: initial.startDate,
            dueDate: initial.dueDate ?? '',
            note: initial.note ?? '',
          }
        : null

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="direction" value={dir} />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm text-gray-600">{copy.person}</span>
          <input name="creditor" defaultValue={fields?.creditor ?? ''} className={fieldClass} />
        </label>
        {/* Không bọc trong <label>: chữ của chip gợi ý sẽ thành tên ô nhập → dùng htmlFor */}
        <div>
          <label htmlFor={amountId} className="text-sm text-gray-600">
            {copy.amount}
          </label>
          <AmountInput id={amountId} name="amount" min={1} step={1000} defaultValue={fields?.amount ?? ''} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={startId} className="text-sm text-gray-600">
            {copy.startDate}
          </label>
          <DatePicker id={startId} name="startDate" defaultValue={fields?.startDate ?? todayISO()} className="mt-1" />
        </div>
        <div>
          <label htmlFor={dueId} className="text-sm text-gray-600">
            Hạn trả (không bắt buộc)
          </label>
          <DatePicker id={dueId} name="dueDate" defaultValue={fields?.dueDate ?? ''} className="mt-1" />
        </div>
      </div>
      <label className="block">
        <span className="text-sm text-gray-600">Ghi chú</span>
        <input name="note" defaultValue={fields?.note ?? ''} className={fieldClass} />
      </label>

      {state.status === 'error' && (
        <p role="alert" className="text-sm text-expense">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className={`w-full rounded bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 sm:w-auto ${colorTransition} ${focusRing}`}
      >
        {isPending ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : copy.add}
      </button>
    </form>
  )
}
