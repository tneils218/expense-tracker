import { useActionState, useId } from 'react'
import { parseGoalForm } from '../lib/goals'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { SavingsGoal, SavingsGoalInput } from '../types/goal'
import { AmountInput } from './AmountInput'
import { DatePicker } from './DatePicker'

interface RawFields {
  name: string
  target: string
  deadline: string
  note: string
}

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; fields: RawFields }

interface Props {
  /** Lưu mục tiêu; trả về thông báo lỗi hoặc null */
  onSubmit: (input: SavingsGoalInput) => Promise<string | null>
  /** Có = chế độ sửa: điền sẵn giá trị, nút "Lưu thay đổi" */
  initial?: SavingsGoal
}

export function GoalForm({ onSubmit, initial }: Props) {
  const targetId = useId()
  const deadlineId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const result = parseGoalForm(formData)
    const error = typeof result === 'string' ? result : await onSubmit(result)
    if (error) {
      const get = (name: keyof RawFields) => formText(formData, name)
      return { status: 'error', message: error, fields: { name: get('name'), target: get('target'), deadline: get('deadline'), note: get('note') } }
    }
    return { status: 'success' }
  }, { status: 'idle' })

  const fields: RawFields | null =
    state.status === 'error'
      ? state.fields
      : initial
        ? { name: initial.name, target: String(initial.target), deadline: initial.deadline ?? '', note: initial.note ?? '' }
        : null

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-sm text-gray-600">Tên mục tiêu</span>
          <input name="name" placeholder="Ví dụ: Quỹ dự phòng, Du lịch Đà Lạt" defaultValue={fields?.name ?? ''} className={fieldClass} />
        </label>
        {/* Không bọc trong <label>: chữ của chip gợi ý sẽ thành tên ô nhập → dùng htmlFor */}
        <div>
          <label htmlFor={targetId} className="text-sm text-gray-600">
            Số tiền cần có (VND)
          </label>
          <AmountInput id={targetId} name="target" min={1} step={1000} defaultValue={fields?.target ?? ''} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={deadlineId} className="text-sm text-gray-600">
            Hạn (không bắt buộc)
          </label>
          <DatePicker id={deadlineId} name="deadline" defaultValue={fields?.deadline ?? ''} className="mt-1" />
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
        {isPending ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : 'Thêm mục tiêu'}
      </button>
    </form>
  )
}
