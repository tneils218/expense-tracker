import { useActionState, useId } from 'react'
import { parseBudgetForm } from '../lib/budget'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import { AmountInput } from './AmountInput'

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; amount: string }

interface Props {
  /** Hạn mức hiện tại (nếu đã đặt) */
  current: number | null
  onSave: (amount: number) => Promise<string | null>
  /** Có khi đã đặt hạn mức → hiện nút "Bỏ hạn mức" */
  onRemove?: (() => Promise<string | null>) | undefined
}

export function BudgetForm({ current, onSave, onRemove }: Props) {
  const amountId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    // Nút "Bỏ hạn mức" là nút submit có name="remove"
    let error: string | null
    if (formText(formData, 'remove') === '1') {
      error = onRemove ? await onRemove() : null
    } else {
      const amount = parseBudgetForm(formData)
      error = typeof amount === 'string' ? amount : await onSave(amount)
    }
    if (error) return { status: 'error', message: error, amount: formText(formData, 'amount') }
    return { status: 'success' }
  }, { status: 'idle' })

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <label htmlFor={amountId} className="text-sm text-gray-600">
          Hạn mức mỗi tháng (VND)
        </label>
        <AmountInput
          id={amountId}
          name="amount"
          min={1}
          step={100000}
          autoFocus
          defaultValue={state.status === 'error' ? state.amount : current === null ? '' : String(current)}
          className={fieldClass}
        />
      </div>
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-expense">
          {state.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onRemove && (
          <button
            type="submit"
            name="remove"
            value="1"
            disabled={isPending}
            className={`rounded-lg px-4 py-2.5 font-medium text-expense hover:bg-expense/10 disabled:opacity-50 ${colorTransition} ${focusRing}`}
          >
            Bỏ hạn mức
          </button>
        )}
        <button
          type="submit"
          disabled={isPending}
          className={`rounded-lg bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          {isPending ? 'Đang lưu…' : 'Lưu hạn mức'}
        </button>
      </div>
    </form>
  )
}
