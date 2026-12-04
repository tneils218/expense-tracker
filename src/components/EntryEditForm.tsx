import { startTransition, useActionState, useId, useState } from 'react'
import { parseEntryEdit, type EditLimits, type EntryEdit } from '../lib/entryEdit'
import { formatDate, formatVND } from '../lib/format'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import { AmountInput } from './AmountInput'
import { ConfirmDialog } from './ConfirmDialog'
import { DatePicker } from './DatePicker'

type FormState = { status: 'idle' } | { status: 'error'; message: string; amount: string; note: string }

interface Props {
  /** Dòng đang sửa: "Ăn uống", "Góp vào Cưới vợ" */
  subject: string
  /** Số đang lưu (độ lớn, > 0) */
  amount: number
  date: string
  note?: string | undefined
  /** Lần tự ghi của khoản định kỳ: giữ đúng ngày của kỳ (đổi ngày làm lệch kỳ) */
  lockDate: boolean
  limits: EditLimits
  /** Nhãn và giải thích nút xóa ("Xóa giao dịch"; lần tự ghi: "Xóa (hoãn kỳ này)") */
  deleteLabel: string
  deleteHint?: string | undefined
  onSave: (edit: EntryEdit) => Promise<string | null>
  onDelete: () => Promise<string | null>
}

/** Sửa / xóa trực tiếp một giao dịch hoặc lần góp / rút. Xóa phải xác nhận qua hộp thoại riêng. */
export function EntryEditForm({ subject, amount, date, note, lockDate, limits, deleteLabel, deleteHint, onSave, onDelete }: Props) {
  const amountId = useId()
  const [confirming, setConfirming] = useState(false)
  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const fail = (message: string): FormState => ({ status: 'error', message, amount: formText(formData, 'amount'), note: formText(formData, 'note') })
    if (formText(formData, 'intent') === 'delete') {
      const error = await onDelete()
      // Thành công thì cả hộp thoại sửa đóng; lỗi thì đóng hộp xác nhận, báo lỗi trong form
      if (error) startTransition(() => setConfirming(false))
      return error ? fail(error) : { status: 'idle' }
    }
    const edit = parseEntryEdit(formData, amount, limits)
    if (typeof edit === 'string') return fail(edit)
    const error = await onSave(edit)
    return error ? fail(error) : { status: 'idle' }
  }, { status: 'idle' })
  const error = state.status === 'error' ? state : null

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <p className="font-medium">{subject}</p>

      <div>
        <label htmlFor={amountId} className="text-sm text-gray-600">
          Số tiền (VND)
        </label>
        <AmountInput id={amountId} name="amount" min={1} step={1000} defaultValue={error?.amount ?? String(amount)} className={fieldClass} />
      </div>

      {lockDate ? (
        <div>
          <input type="hidden" name="date" value={date} />
          <p className="text-sm text-gray-600">
            Ngày <span className="font-medium text-gray-900">{formatDate(date)}</span>
          </p>
          <p className="mt-0.5 text-xs text-gray-500">Lần tự ghi giữ đúng ngày của kỳ.</p>
        </div>
      ) : (
        <label className="block">
          <span className="text-sm text-gray-600">Ngày</span>
          <DatePicker name="date" aria-label="Ngày" defaultValue={date} />
        </label>
      )}

      <label className="block">
        <span className="text-sm text-gray-600">Ghi chú</span>
        <input name="note" placeholder="Không bắt buộc" defaultValue={error?.note ?? note ?? ''} className={fieldClass} />
      </label>

      {error && (
        <p role="alert" className="text-sm text-expense">
          {error.message}
        </p>
      )}

      {/* Nút đầu tiên trong DOM là nút mặc định khi nhấn Enter → Lưu; hiển thị đảo lại trên màn rộng */}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <button
          type="submit"
          name="intent"
          value="save"
          disabled={isPending}
          className={`rounded bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          {isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={isPending}
          className={`rounded border border-expense/40 px-4 py-2 font-medium text-expense hover:bg-expense/10 disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          {deleteLabel}
        </button>
      </div>

      {/* Nằm trong form: nút xác nhận submit form với intent=delete */}
      {confirming && (
        <ConfirmDialog
          title="Xóa giao dịch này?"
          confirmLabel={deleteLabel}
          confirmName="intent"
          confirmValue="delete"
          pending={isPending}
          onCancel={() => setConfirming(false)}
        >
          <p>
            <span className="font-medium text-gray-900">{subject}</span> {formatVND(amount)}, ngày {formatDate(date)}.
          </p>
          {deleteHint && <p>{deleteHint}</p>}
          <p>Không hoàn tác được.</p>
        </ConfirmDialog>
      )}
    </form>
  )
}
