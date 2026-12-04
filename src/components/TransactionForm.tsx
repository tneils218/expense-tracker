import { useActionState, useId, useState } from 'react'
import { isDebtLinked } from '../lib/debt'
import { todayISO } from '../lib/format'
import { CATEGORY_ICONS, SOURCE_ICONS } from '../lib/icons'
import { CATEGORY_LABELS, SOURCE_LABELS } from '../lib/labels'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText, parsePaymentEditForm, parseTransactionForm } from '../lib/transactionForm'
import { REGULAR_EXPENSE_CATEGORIES, REGULAR_INCOME_SOURCES, type Transaction, type TransactionInput } from '../types/transaction'
import { AmountInput } from './AmountInput'
import { ChoiceChips } from './ChoiceChips'
import { DatePicker } from './DatePicker'

type Kind = Transaction['kind']

// Giá trị thô người dùng đã nhập — trả lại khi lỗi để form không bị xóa trắng
// (React 19 tự reset <form action> sau mỗi lần submit).
interface RawFields {
  amount: string
  date: string
  note: string
  choice: string
}

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; fields: RawFields }

interface Props {
  /** Lưu giao dịch; trả về thông báo lỗi hoặc null */
  onSubmit: (input: TransactionInput) => Promise<string | null>
  /** Có = chế độ sửa: điền sẵn giá trị, nút "Lưu thay đổi", không khung card (nằm trong hộp thoại) */
  initial?: Transaction
}

const KINDS: readonly { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Khoản chi' },
  { value: 'income', label: 'Khoản thu' },
]

export function TransactionForm({ onSubmit, initial }: Props) {
  // `kind` controlled vì nó quyết định nhóm lựa chọn nào được hiển thị.
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense')
  // Lần trả nợ chỉ sửa số tiền / ngày / ghi chú — danh mục 'debt' gắn với khoản nợ, không đổi được ở đây.
  const payment = initial && isDebtLinked(initial) ? initial : null
  const amountId = useId()
  const dateId = useId()

  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const result = payment ? parsePaymentEditForm(formData, payment) : parseTransactionForm(formData)
    const error = typeof result === 'string' ? result : await onSubmit(result)
    if (error) {
      return {
        status: 'error',
        message: error,
        fields: {
          amount: formText(formData, 'amount'),
          date: formText(formData, 'date'),
          note: formText(formData, 'note'),
          choice: formText(formData, kind === 'expense' ? 'category' : 'source'),
        },
      }
    }
    return { status: 'success' }
  }, { status: 'idle' })

  // Lỗi → giá trị vừa gõ; sửa → giá trị cũ; thêm mới → mặc định
  const fields: RawFields | null =
    state.status === 'error'
      ? state.fields
      : initial
        ? {
            amount: String(initial.amount),
            date: initial.date,
            note: initial.note ?? '',
            choice: initial.kind === 'income' ? initial.source : initial.category,
          }
        : null
  const isExpense = kind === 'expense'
  const submitLabel = initial ? 'Lưu thay đổi' : isExpense ? 'Thêm khoản chi' : 'Thêm khoản thu'

  return (
    <form action={formAction} className={initial ? 'space-y-5' : 'space-y-5 rounded-xl border border-gray-200 bg-surface p-5'} noValidate>
      {/* Nút chuyển Chi/Thu: radio thật (bàn phím, trình đọc màn hình), trông như một công tắc */}
      {/* React reset form sau mỗi lần submit (kể cả khi lỗi) → radio controlled bị trả về mặc định trong DOM
          dù state vẫn giữ. Giá trị gửi đi lấy từ ô ẩn theo state; radio chỉ là giao diện. */}
      <input type="hidden" name="kind" value={kind} />
      <fieldset hidden={payment !== null}>
        <legend className="sr-only">Loại giao dịch</legend>
        <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-1">
          {KINDS.map((k) => (
            <label
              key={k.value}
              className={`cursor-pointer rounded-md py-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${colorTransition} ${
                kind === k.value ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <input
                type="radio"
                name="kindChoice"
                value={k.value}
                checked={kind === k.value}
                onChange={() => setKind(k.value)}
                className="sr-only"
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* "₫" nằm ngoài <label> để tên của ô nhập chỉ là "Số tiền" */}
      <div>
        <label htmlFor={amountId} className="text-sm text-gray-600">
          Số tiền
        </label>
        <div className="relative mt-1">
          <AmountInput
            id={amountId}
            name="amount"
            min={1}
            step={1000}
            placeholder="0"
            defaultValue={fields?.amount ?? ''}
            className={`w-full rounded-lg border border-gray-300 bg-surface py-2 pr-10 pl-3 text-3xl font-semibold tracking-tight placeholder:text-gray-300 ${focusRing}`}
          />
          {/* h-[54px]: chỉ phủ chiều cao ô nhập, không phủ hàng gợi ý bên dưới */}
          <span aria-hidden="true" className="pointer-events-none absolute top-0 right-3 grid h-[54px] place-items-center text-xl text-gray-400">
            ₫
          </span>
        </div>
      </div>

      {/* key theo loại → đổi Chi/Thu là mount lại nhóm chip, lựa chọn mặc định đúng nhóm mới */}
      {payment ? null : isExpense ? (
        <ChoiceChips
          key="category"
          legend="Danh mục"
          name="category"
          defaultValue={fields?.choice}
          options={REGULAR_EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c], icon: CATEGORY_ICONS[c] }))}
        />
      ) : (
        <ChoiceChips
          key="source"
          legend="Nguồn thu"
          name="source"
          defaultValue={fields?.choice}
          options={REGULAR_INCOME_SOURCES.map((s) => ({ value: s, label: SOURCE_LABELS[s], icon: SOURCE_ICONS[s] }))}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        {/* htmlFor thay vì bọc <label>: trong ô ngày còn có nút "Mở lịch" */}
        <div>
          <label htmlFor={dateId} className="text-sm text-gray-600">
            Ngày
          </label>
          <DatePicker id={dateId} name="date" defaultValue={fields?.date ?? todayISO()} className="mt-1 sm:w-44" />
        </div>
        <label className="block">
          <span className="text-sm text-gray-600">Ghi chú</span>
          <input name="note" placeholder="Không bắt buộc" defaultValue={fields?.note ?? ''} className={fieldClass} />
        </label>
      </div>

      {state.status === 'error' && (
        <p role="alert" className="text-sm text-expense">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className={`w-full rounded-lg bg-accent px-4 py-2.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
      >
        {isPending ? 'Đang lưu…' : submitLabel}
      </button>
    </form>
  )
}
