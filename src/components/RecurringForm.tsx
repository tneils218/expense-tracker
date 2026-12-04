import { useActionState, useId, useState } from 'react'
import { todayISO } from '../lib/format'
import { CATEGORY_ICONS, SOURCE_ICONS } from '../lib/icons'
import { CATEGORY_LABELS, DEBT_COPY, RECURRING_KIND_LABELS, SOURCE_LABELS } from '../lib/labels'
import { NEW_DEBT, parseNewDebtFields, type DebtOption } from '../lib/debt'
import { NEW_GOAL, parseNewGoalFields, type GoalOption } from '../lib/goals'
import { isRecurringDebt, parseRecurringForm, recurringAutoName, scheduledDate } from '../lib/recurring'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { NewTarget, Recurring, RecurringInput } from '../types/recurring'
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
  goalName: string
  goalTarget: string
  goalDeadline: string
  debtPerson: string
  debtAmount: string
  debtStart: string
  debtDue: string
}

type FormState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; fields: RawFields }

interface Props {
  /** Lưu khoản định kỳ; trả về thông báo lỗi hoặc null */
  /** `newTarget`: chọn "+ Tạo … mới" → mục tiêu / khoản nợ cần tạo trước khi lưu khoản định kỳ */
  onSubmit: (input: RecurringInput, newTarget?: NewTarget) => Promise<string | null>
  /** Có = chế độ sửa: điền sẵn giá trị, nút "Lưu thay đổi", không đổi loại (thu / chi / tiết kiệm) */
  initial?: Recurring
  /** Các khoản nợ / cho vay có thể gắn để trả / thu tự động hằng tháng */
  debts?: readonly DebtOption[]
  /** Các mục tiêu tiết kiệm có thể góp tự động hằng tháng */
  goals?: readonly GoalOption[]
}

const KINDS: readonly Kind[] = ['expense', 'income', 'saving']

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
  // Mục tiêu đang chọn: mục tiêu có sẵn hoặc NEW_GOAL ("Tạo mục tiêu mới" → hiện thêm ô nhập mục tiêu)
  const [goalChoice, setGoalChoice] = useState<string>(initial?.kind === 'saving' ? initial.goalId : (goals[0]?.id ?? NEW_GOAL))
  const isNewGoal = goals.length === 0 || goalChoice === NEW_GOAL
  const goalNameId = useId()
  const goalTargetId = useId()
  const goalDeadlineId = useId()
  const debtId = useId()
  // Khoản nợ đang chọn: khoản có sẵn đúng chiều hoặc NEW_DEBT ("Tạo … mới" → hiện thêm ô nhập khoản nợ)
  const [debtChoice, setDebtChoice] = useState<string>(initial && isRecurringDebt(initial) ? initial.debtId : '')
  const debtPersonId = useId()
  const debtAmountId = useId()
  const debtStartId = useId()
  const debtDueId = useId()
  const amountId = useId()
  const startId = useId()
  const today = todayISO()

  const names = { debts: new Map(debts.map((d) => [d.id, d.name])), goals: new Map(goals.map((g) => [g.id, g.name])) }

  const [state, formAction, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    // Tạo mục tiêu / khoản nợ mới ngay trong form: kiểm tra nó trước, tên khoản lấy theo nó.
    // App tạo nó rồi mới tạo khoản định kỳ trỏ tới nó.
    const submit = async (): Promise<string | null> => {
      const choiceField = formText(formData, kind === 'expense' ? 'category' : 'source')
      if (kind === 'saving' && formText(formData, 'goalId') === NEW_GOAL) {
        const goal = parseNewGoalFields(formData)
        if (typeof goal === 'string') return goal
        const result = parseRecurringForm(formData, { ...names, goals: new Map([...names.goals, [NEW_GOAL, goal.name]]) })
        return typeof result === 'string' ? result : onSubmit(result, { kind: 'goal', input: goal })
      }
      if (kind !== 'saving' && choiceField === 'debt' && formText(formData, 'debtId') === NEW_DEBT) {
        const debt = parseNewDebtFields(formData, kind === 'expense' ? 'owe' : 'lent')
        if (typeof debt === 'string') return debt
        const result = parseRecurringForm(formData, { ...names, debts: new Map([...names.debts, [NEW_DEBT, debt.creditor]]) })
        return typeof result === 'string' ? result : onSubmit(result, { kind: 'debt', input: debt })
      }
      const result = parseRecurringForm(formData, names)
      return typeof result === 'string' ? result : onSubmit(result)
    }
    const error = await submit()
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
          goalName: get('goalName'),
          goalTarget: get('goalTarget'),
          goalDeadline: get('goalDeadline'),
          debtPerson: get('debtPerson'),
          debtAmount: get('debtAmount'),
          debtStart: get('debtStart'),
          debtDue: get('debtDue'),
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
            goalName: '',
            goalTarget: '',
            goalDeadline: '',
            debtPerson: '',
            debtAmount: '',
            debtStart: '',
            debtDue: '',
          }
        : null
  const isExpense = kind === 'expense'
  const isSaving = kind === 'saving'
  // Chỉ khoản đúng chiều: chi → khoản mình nợ, thu → khoản cho vay
  const debtChoices = debts.filter((d) => d.direction === (isExpense ? 'owe' : 'lent'))
  const isDebt = !isSaving && choice === 'debt'
  const debtCopy = DEBT_COPY[isExpense ? 'owe' : 'lent']
  // Lựa chọn cũ không thuộc chiều hiện tại (vừa đổi chi ↔ thu) → về khoản đầu tiên, không có thì tạo mới
  const selectedDebt =
    debtChoice === NEW_DEBT || debtChoices.some((d) => d.id === debtChoice) ? debtChoice : (debtChoices[0]?.id ?? NEW_DEBT)
  const isNewDebt = selectedDebt === NEW_DEBT
  // Khoản cũ có tên riêng (khác tên tự đặt) → vẫn hiện ô tên để không mất tên đó khi sửa
  const hasCustomName = initial !== undefined && initial.name !== recurringAutoName(initial, names)
  const showName = !isSaving && (choice === 'other' || hasCustomName)

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {/* React reset form sau mỗi lần submit (kể cả khi lỗi) → radio controlled bị trả về mặc định trong DOM
          dù state vẫn giữ. Giá trị gửi đi lấy từ ô ẩn theo state; radio chỉ là giao diện. */}
      <input type="hidden" name="kind" value={kind} />
      {/* Sửa: giữ nguyên loại (tab loại hiện ở hộp thoại sửa) */}
      {!initial && (
      <fieldset>
        <legend className="sr-only">Loại khoản định kỳ</legend>
        <div className="grid grid-cols-3 rounded-lg bg-gray-100 p-1">
          {KINDS.map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-md py-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${colorTransition} ${
                kind === k ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <input
                type="radio"
                name="kindChoice"
                value={k}
                checked={kind === k}
                onChange={() => {
                  setKind(k)
                  setChoice('')
                }}
                className="sr-only"
              />
              {RECURRING_KIND_LABELS[k]}
            </label>
          ))}
        </div>
      </fieldset>
      )}

      {isSaving ? (
        <div className="space-y-3">
          <div>
            {/* Ô ẩn theo state, cùng lý do với ô "kind" (select controlled cũng bị reset trong DOM) */}
            <input type="hidden" name="goalId" value={isNewGoal ? NEW_GOAL : goalChoice} />
            {goals.length === 0 ? (
              // Chưa có mục tiêu nào: không cần ô chọn, tạo luôn mục tiêu mới
              <>
                <p className="text-sm text-gray-600">Góp vào mục tiêu mới</p>
              </>
            ) : (
              <>
                <label htmlFor={goalId} className="text-sm text-gray-600">
                  Góp vào mục tiêu
                </label>
                <select
                  id={goalId}
                  value={goalChoice}
                  onChange={(e) => setGoalChoice(e.target.value)}
                  className={fieldClass}
                >
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                  <option value={NEW_GOAL}>+ Tạo mục tiêu mới</option>
                </select>
              </>
            )}
            <p className="mt-1 text-xs text-gray-500">
              Mỗi tháng tự ghi một lần góp vào mục tiêu, không vượt số còn thiếu. Đạt mục tiêu thì tự dừng.
            </p>
          </div>

          {/* Mục tiêu mới: lưu khoản định kỳ sẽ tạo luôn mục tiêu này ở trang Tiết kiệm */}
          {isNewGoal && (
            <div className="grid items-start gap-3 rounded-lg border border-dashed border-gray-300 p-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor={goalNameId} className="text-sm text-gray-600">
                  Tên mục tiêu
                </label>
                <input
                  id={goalNameId}
                  name="goalName"
                  placeholder="Ví dụ: Quỹ dự phòng, Du lịch Đà Lạt"
                  defaultValue={fields?.goalName ?? ''}
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor={goalTargetId} className="text-sm text-gray-600">
                  Số tiền cần có (VND)
                </label>
                <AmountInput id={goalTargetId} name="goalTarget" min={1} step={1000} defaultValue={fields?.goalTarget ?? ''} className={fieldClass} />
              </div>
              <div>
                <label htmlFor={goalDeadlineId} className="text-sm text-gray-600">
                  Hạn (không bắt buộc)
                </label>
                <DatePicker id={goalDeadlineId} name="goalDeadline" defaultValue={fields?.goalDeadline ?? ''} className="mt-1" />
              </div>
            </div>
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
            // "Trả nợ": chọn khoản nợ có sẵn hoặc tạo mới ngay bên dưới
            { value: 'debt', label: CATEGORY_LABELS.debt, icon: CATEGORY_ICONS.debt },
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
            { value: 'debt', label: SOURCE_LABELS.debt, icon: SOURCE_ICONS.debt },
          ]}
        />
      )}

      {isDebt && (
        <div className="space-y-3">
          <div>
            {/* Ô ẩn theo state: select controlled bị form reset trả về mặc định trong DOM */}
            <input type="hidden" name="debtId" value={selectedDebt} />
            {debtChoices.length === 0 ? (
              // Chưa có khoản nào đúng chiều: không cần ô chọn, tạo luôn khoản mới
              <p className="text-sm text-gray-600">{isExpense ? 'Trả cho khoản nợ mới' : 'Thu cho khoản cho vay mới'}</p>
            ) : (
              <>
                <label htmlFor={debtId} className="text-sm text-gray-600">
                  {isExpense ? 'Khoản nợ cần trả' : 'Khoản cho vay cần thu'}
                </label>
                <select id={debtId} value={selectedDebt} onChange={(e) => setDebtChoice(e.target.value)} className={fieldClass}>
                  {debtChoices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                  <option value={NEW_DEBT}>{isExpense ? '+ Tạo khoản nợ mới' : '+ Tạo khoản cho vay mới'}</option>
                </select>
              </>
            )}
            <p className="mt-1 text-xs text-gray-500">
              {isExpense
                ? 'Mỗi tháng tự ghi một lần trả vào khoản nợ này, không vượt số còn nợ. Trả đủ thì tự dừng.'
                : 'Mỗi tháng tự ghi một lần thu cho khoản cho vay này, không vượt số còn lại. Thu đủ thì tự dừng.'}
            </p>
          </div>

          {/* Khoản mới: lưu khoản định kỳ sẽ tạo luôn khoản này ở trang Nợ */}
          {isNewDebt && (
            <div className="grid items-start gap-3 rounded-lg border border-dashed border-gray-300 p-3 sm:grid-cols-2">
              <div>
                <label htmlFor={debtPersonId} className="text-sm text-gray-600">
                  {debtCopy.person}
                </label>
                <input id={debtPersonId} name="debtPerson" defaultValue={fields?.debtPerson ?? ''} className={fieldClass} />
              </div>
              <div>
                <label htmlFor={debtAmountId} className="text-sm text-gray-600">
                  {debtCopy.amount}
                </label>
                <AmountInput id={debtAmountId} name="debtAmount" min={1} step={1000} defaultValue={fields?.debtAmount ?? ''} className={fieldClass} />
              </div>
              <div>
                <label htmlFor={debtStartId} className="text-sm text-gray-600">
                  {debtCopy.startDate}
                </label>
                <DatePicker id={debtStartId} name="debtStart" defaultValue={fields?.debtStart || today} className="mt-1" />
              </div>
              <div>
                <label htmlFor={debtDueId} className="text-sm text-gray-600">
                  Hạn trả (không bắt buộc)
                </label>
                <DatePicker id={debtDueId} name="debtDue" defaultValue={fields?.debtDue ?? ''} className="mt-1" />
              </div>
            </div>
          )}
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
