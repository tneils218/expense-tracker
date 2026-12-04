import { useActionState, useId } from 'react'
import { parseAdjustForm } from '../lib/adjust'
import { formatVND } from '../lib/format'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import { AmountInput } from './AmountInput'

type FormState = { status: 'idle' } | { status: 'error'; message: string; amount: string; note: string }

/** Thao tác phụ trong hộp thoại (hoãn / bỏ hoãn kỳ tự ghi) */
interface AdjustExtra {
  label: string
  /** Giải thích ngắn hiện dưới nút */
  hint: string
  run: () => Promise<string | null>
}

interface Props {
  /** Dòng đang sửa sai: "Ăn uống, ngày 04/12/2026" */
  subject: string
  /** Số hiện tại (gốc + dòng điều chỉnh nếu có), luôn ≥ 0 */
  current: number
  /** Tăng tối đa (số nợ còn lại, số dư mục tiêu khi rút); null = không giới hạn */
  maxIncrease: number | null
  /** Giảm tối đa (số dư mục tiêu khi góp); null = không giới hạn */
  maxDecrease: number | null
  /** false = đã điều chỉnh một lần, không điều chỉnh lại được */
  canAdjust: boolean
  /** Nhập 0 nghĩa là gì ("app xóa hẳn giao dịch", "hoãn kỳ này") — hiện trong gợi ý */
  zeroHint: string
  /** Lý do không điều chỉnh được nữa / còn làm được gì — hiện khi canAdjust = false */
  lockedText: string
  /** Ghi điều chỉnh về số đúng (0 = xóa / hoãn tùy loại, nơi gọi quyết định); trả về thông báo lỗi hoặc null */
  onAdjust: (correct: number, note?: string) => Promise<string | null>
  /** Có = xóa được (giao dịch / lần góp nhập tay) */
  onDelete?: (() => Promise<string | null>) | undefined
  /** Có = thao tác phụ (hoãn / bỏ hoãn kỳ tự ghi) */
  extra?: AdjustExtra | null | undefined
}

/**
 * Sửa sai một dòng trong sổ (không sửa trực tiếp): điều chỉnh một lần (ghi dòng chênh lệch),
 * xóa hẳn (dòng nhập tay), hoặc hoãn / bỏ hoãn (lần tự ghi của khoản định kỳ).
 */
export function AdjustForm({ subject, current, maxIncrease, maxDecrease, canAdjust, zeroHint, lockedText, onAdjust, onDelete, extra }: Props) {
  const amountId = useId()
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const fail = (message: string): FormState => ({ status: 'error', message, amount: formText(formData, 'amount'), note: formText(formData, 'note') })
    const intent = formText(formData, 'intent')
    let error: string | null
    if (intent === 'delete' && onDelete) error = await onDelete()
    else if (intent === 'extra' && extra) error = await extra.run()
    else {
      const values = parseAdjustForm(formData, current, maxIncrease, maxDecrease)
      if (typeof values === 'string') return fail(values)
      error = await onAdjust(values.correct, values.note)
    }
    return error ? fail(error) : { status: 'idle' }
  }, { status: 'idle' })
  const error = state.status === 'error' ? state : null
  const secondary = `rounded border px-4 py-2 font-medium disabled:opacity-50 ${colorTransition} ${focusRing}`

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-gray-50 p-3 text-sm">
        <dt className="text-gray-500">Giao dịch</dt>
        <dd className="font-medium">{subject}</dd>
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
              App ghi thêm một dòng điều chỉnh bằng phần chênh lệch, dòng gốc giữ nguyên. Mỗi dòng chỉ điều chỉnh được một
              lần. Nhập 0: {zeroHint}.
            </p>
          </div>

          <label className="block">
            <span className="text-sm text-gray-600">Lý do</span>
            <input name="note" placeholder="Không bắt buộc, ví dụ: nhập thừa số 0" defaultValue={error?.note ?? ''} className={fieldClass} />
          </label>
        </>
      ) : (
        <p className="text-sm text-gray-600">{lockedText}</p>
      )}

      {extra && <p className="text-sm text-gray-600">{extra.hint}</p>}

      {error && (
        <p role="alert" className="text-sm text-expense">
          {error.message}
        </p>
      )}

      {/* Nút đầu tiên trong DOM là nút mặc định khi nhấn Enter → Ghi điều chỉnh; hiển thị đảo lại trên màn rộng */}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap sm:justify-start">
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
        {extra && (
          <button type="submit" name="intent" value="extra" disabled={isPending} className={`${secondary} border-accent text-accent hover:bg-accent/10`}>
            {extra.label}
          </button>
        )}
        {onDelete && (
          <button type="submit" name="intent" value="delete" disabled={isPending} className={`${secondary} border-expense/40 text-expense hover:bg-expense/10`}>
            Xóa giao dịch
          </button>
        )}
      </div>
    </form>
  )
}
