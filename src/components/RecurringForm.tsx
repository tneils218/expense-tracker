import { useActionState, useId, useState } from 'react'
import { todayISO } from '../lib/format'
import { CATEGORY_ICONS, SOURCE_ICONS } from '../lib/icons'
import { CATEGORY_LABELS, SOURCE_LABELS } from '../lib/labels'
import type { DebtOption } from '../lib/debt'
import type { GoalOption } from '../lib/goals'
import { isRecurringDebt, parseRecurringForm, recurringAutoName, scheduledDate } from '../lib/recurring'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { Recurring, RecurringInput } from '../types/recurring'
import { REGULAR_EXPENSE_CATEGORIES, REGULAR_INCOME_SOURCES } from '../types/transaction'
import { AmountInput } from './AmountInput'
import { ChoiceChips } from './ChoiceChips'
import { DatePicker } from './DatePicker'

type Kind = RecurringInput['kind']

interface RawFields {
  name: string
  amount: string
  startDate: string
  note: string
  choice: string
  debtId: string
  goalId: string
}

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; fields: RawFields }

interface Props {
  /** Lưu khoản định kỳ; trả về thông báo lỗi hoặc null */
  onSubmit: (input: RecurringInput) => Promise<string | null>
  /** Có = chế độ sửa: điền sẵn giá trị, nút "Lưu thay đổi" */
  initial?: Recurring
  /** Các khoản nợ / cho vay có thể gắn để trả / thu tự động hằng tháng */
  debts?: readonly DebtOption[]
  /** Các mục tiêu tiết kiệm có thể góp tự động hằng tháng */
  goals?: readonly GoalOption[]
}

const KINDS: readonly { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Khoản chi' },
  { value: 'income', label: 'Khoản thu' },
  { value: 'saving', label: 'Tiết kiệm' },
]

/** Danh mục / nguồn đã chọn của khoản có sẵn (khoản tiết kiệm không có) */
function choiceOf(rule: Recurring): string {
  if (rule.kind === 'income') return rule.source
  if (rule.kind === 'expense') return rule.category
  return ''
}

export function RecurringForm({ onSubmit, initial, debts = [], goals = [] }: Props) {
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense')
  // Lựa chọn danh mục / nguồn đang chọn: "Trả nợ" / "Thu nợ" làm hiện ô chọn khoản nợ
  const [choice, setChoice] = useState<string>(initial ? choiceOf(initial) : '')
  const goalId = useId()
  const debtId = useId()
  const amountId = useId()
  const startId = useId()
  const today = todayISO()

  const names = { debts: new Map(debts.map((d) => [d.id, d.name])), goals: new Map(goals.map((g) => [g.id, g.name])) }

  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const result = parseRecurringForm(formData, names)
    const error = typeof result === 'string' ? result : await onSubmit(result)
    if (error) {
      const get = (name: string) => formText(formData, name)
      return {
        status: 'error',
        message: error,
        fields: {
          name: get('name'),
          amount: get('amount'),
          startDate: get('startDate'),
          note: get('note'),
          choice: kind === 'saving' ? '' : get(kind === 'expense' ? 'category' : 'source'),
          debtId: get('debtId'),
          goalId: get('goalId'),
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
            name: initial.name,
            amount: String(initial.amount),
            // Ghép lại "ngày bắt đầu" từ tháng bắt đầu + ngày trong tháng
            startDate: scheduledDate(initial.startMonth, initial.dayOfMonth),
            note: initial.note ?? '',
            choice: choiceOf(initial),
            debtId: isRecurringDebt(initial) ? initial.debtId : '',
            goalId: initial.kind === 'saving' ? initial.goalId : '',
          }
        : null
  const isExpense = kind === 'expense'
  const isSaving = kind === 'saving'
  // Chỉ khoản đúng chiều: chi → khoản mình nợ, thu → khoản cho vay
  const debtChoices = debts.filter((d) => d.direction === (isExpense ? 'owe' : 'lent'))
  const isDebt = !isSaving && choice === 'debt' && debtChoices.length > 0
  // Khoản cũ có tên riêng (khác tên tự đặt) → vẫn hiện ô tên để không mất tên đó khi sửa
  const hasCustomName = initial !== undefined && initial.name !== recurringAutoName(initial, names)
  const showName = !isSaving && (choice === 'other' || hasCustomName)

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <fieldset>
        <legend className="sr-only">Loại khoản định kỳ</legend>
        <div className="grid grid-cols-3 rounded-lg bg-gray-100 p-1">
          {KINDS.map((k) => (
            <label
              key={k.value}
              className={`cursor-pointer rounded-md py-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${colorTransition} ${
                kind === k.value ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <input
                type="radio"
                name="kind"
                value={k.value}
                checked={kind === k.value}
                onChange={() => {
                  setKind(k.value)
                  setChoice('')
                }}
                className="sr-only"
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>

      {isSaving ? (
        <div>
          <label htmlFor={goalId} className="text-sm text-gray-600">
            Góp vào mục tiêu
          </label>
          {goals.length === 0 ? (
            <p className="mt-1 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-600">
              Chưa có mục tiêu tiết kiệm nào. Tạo mục tiêu ở trang Tiết kiệm trước.
            </p>
          ) : (
            <>
              <select id={goalId} name="goalId" defaultValue={fields?.goalId ?? ''} className={fieldClass}>
                <option value="">Chọn mục tiêu</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Mỗi tháng tự ghi một lần góp vào mục tiêu, không vượt số còn thiếu. Đạt mục tiêu thì tự dừng.
              </p>
            </>
          )}
        </div>
      ) : isExpense ? (
        <ChoiceChips
          key="category"
          legend="Danh mục"
          name="category"
          defaultValue={fields?.choice}
          onChange={setChoice}
          options={[
            ...REGULAR_EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c], icon: CATEGORY_ICONS[c] })),
            // "Trả nợ" chỉ có khi đã có khoản nợ để gắn
            ...(debtChoices.length > 0 ? [{ value: 'debt', label: CATEGORY_LABELS.debt, icon: CATEGORY_ICONS.debt }] : []),
          ]}
        />
      ) : (
        <ChoiceChips
          key="source"
          legend="Nguồn thu"
          name="source"
          defaultValue={fields?.choice}
          onChange={setChoice}
          options={[
            ...REGULAR_INCOME_SOURCES.map((s) => ({ value: s, label: SOURCE_LABELS[s], icon: SOURCE_ICONS[s] })),
            ...(debtChoices.length > 0 ? [{ value: 'debt', label: SOURCE_LABELS.debt, icon: SOURCE_ICONS.debt }] : []),
          ]}
        />
      )}

      {isDebt && (
        <div>
          <label htmlFor={debtId} className="text-sm text-gray-600">
            {isExpense ? 'Khoản nợ cần trả' : 'Khoản cho vay cần thu'}
          </label>
          <select id={debtId} name="debtId" defaultValue={fields?.debtId ?? ''} className={fieldClass}>
            <option value="">{isExpense ? 'Chọn khoản nợ' : 'Chọn khoản cho vay'}</option>
            {debtChoices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">
            {isExpense
              ? 'Mỗi tháng tự ghi một lần trả vào khoản nợ này, không vượt số còn nợ. Trả đủ thì tự dừng.'
              : 'Mỗi tháng tự ghi một lần thu cho khoản cho vay này, không vượt số còn lại. Thu đủ thì tự dừng.'}
          </p>
        </div>
      )}

      {/* Tên khoản lấy theo lựa chọn ở trên; chỉ "Khác" (hoặc khoản cũ đã có tên riêng) mới cần ô tên.
          Không có ô tên → ô số tiền chiếm cả hàng. */}
      <div className={`grid items-start gap-3 ${showName ? 'sm:grid-cols-2' : ''}`}>
        {showName && (
          <label className="block">
            <span className="text-sm text-gray-600">Tên khoản</span>
            <input
              name="name"
              placeholder={isExpense ? 'Ví dụ: Internet, học phí' : 'Ví dụ: Cho thuê phòng'}
              defaultValue={fields?.name ?? ''}
              className={fieldClass}
            />
          </label>
        )}
        <div>
          <label htmlFor={amountId} className="text-sm text-gray-600">
            Số tiền mỗi tháng (VND)
          </label>
          <AmountInput id={amountId} name="amount" min={1} step={1000} defaultValue={fields?.amount ?? ''} className={fieldClass} />
        </div>
      </div>

      {/* Một ô ngày thay cho "ngày trong tháng" + "tháng bắt đầu": ngày → lặp lại, tháng → bắt đầu */}
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={startId} className="text-sm text-gray-600">
            Ngày bắt đầu
          </label>
          <DatePicker id={startId} name="startDate" defaultValue={fields?.startDate ?? today} className="mt-1" />
          <p className="mt-1 text-xs text-gray-500">
            Lặp lại vào ngày này hằng tháng (tháng thiếu ngày thì ghi ngày cuối tháng). Các tháng đã qua được ghi ngay.
          </p>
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
        {isPending
          ? 'Đang lưu…'
          : initial
            ? 'Lưu thay đổi'
            : isSaving
              ? 'Thêm khoản tiết kiệm định kỳ'
              : isExpense
                ? 'Thêm khoản chi định kỳ'
                : 'Thêm khoản thu định kỳ'}
      </button>
    </form>
  )
}
