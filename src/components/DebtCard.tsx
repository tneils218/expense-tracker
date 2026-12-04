import { adjustmentLabel } from '../lib/adjust'
import { CalendarClock, CircleAlert, CircleCheck, Clock, Pencil, Trash2 } from 'lucide-react'
import { startTransition, useActionState, useState } from 'react'
import { parsePaymentForm, type DebtProgress } from '../lib/debt'
import { formatDate, formatVND, todayISO } from '../lib/format'
import { DEBT_COPY } from '../lib/labels'
import { colorTransition, controlClass, focusRing } from '../lib/styles'
import { formText } from '../lib/transactionForm'
import type { Debt, DebtInput } from '../types/debt'
import type { DebtLinkedInput, Transaction } from '../types/transaction'
import type { AutoPlan } from '../lib/recurring'
import type { Recurring, SkipAction } from '../types/recurring'
import { AmountInput } from './AmountInput'
import { DatePicker } from './DatePicker'
import { DebtForm } from './DebtForm'
import { EditDialog } from './EditDialog'
import { EntryHistory } from './EntryHistory'
import { PlanSchedule } from './PlanSchedule'

type PayState = { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string; amount: string; date: string }

interface Props {
  debt: Debt
  progress: DebtProgress
  /** Lưu lần trả (mình nợ) / lần thu (cho vay); trả về thông báo lỗi hoặc null */
  onPay: (input: DebtLinkedInput) => Promise<string | null>
  onDelete: () => Promise<void>
  /** Lưu bản sửa khoản nợ; trả về thông báo lỗi hoặc null */
  onEdit: (input: DebtInput) => Promise<string | null>
  /** Các lần trả (mình nợ) / thu (cho vay) của khoản này */
  history?: readonly Transaction[]
  /** Khoản định kỳ đang tự trả / thu cho khoản này */
  autoPlans?: readonly AutoPlan[]
  /** Hoãn / bỏ hoãn kỳ của một khoản định kỳ (kể cả kỳ đã tự ghi) */
  onSkip?: (rule: Recurring, action: SkipAction) => Promise<void>
}

/** Huy hiệu trạng thái: luôn có icon + chữ, không chỉ dựa vào màu. */
function StatusBadge({ progress, doneLabel }: { progress: DebtProgress; doneLabel: string }) {
  const { isPaidOff, isOverdue, daysToDue } = progress
  const base = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium'
  if (isPaidOff) {
    return (
      <span className={`${base} bg-income/10 text-income`}>
        <CircleCheck size={14} aria-hidden="true" /> {doneLabel}
      </span>
    )
  }
  if (isOverdue && daysToDue !== null) {
    return (
      <span className={`${base} bg-expense/10 text-expense`}>
        <CircleAlert size={14} aria-hidden="true" /> Quá hạn {-daysToDue} ngày
      </span>
    )
  }
  if (daysToDue !== null && daysToDue <= 7) {
    return (
      <span className={`${base} bg-gray-100 text-gray-700`}>
        <Clock size={14} aria-hidden="true" /> {daysToDue === 0 ? 'Hạn hôm nay' : `Còn ${daysToDue} ngày`}
      </span>
    )
  }
  return null
}

export function DebtCard({ debt, progress, onPay, onDelete, onEdit, history = [], autoPlans = [], onSkip = async () => {} }: Props) {
  const [editing, setEditing] = useState(false)
  const copy = DEBT_COPY[debt.direction]
  const lent = debt.direction === 'lent'
  const [state, payAction, isPending] = useActionState<PayState, FormData>(async (_prev, formData) => {
    const result = parsePaymentForm(formData, debt, progress.remaining)
    const error = typeof result === 'string' ? result : await onPay(result)
    if (error) {
      return { status: 'error', message: error, amount: formText(formData, 'amount'), date: formText(formData, 'date') }
    }
    return { status: 'success' }
  }, { status: 'idle' })

  const error = state.status === 'error' ? state : null
  const headingId = `debt-${debt.id}`
  const errorId = `debt-${debt.id}-error`

  return (
    <article
      aria-labelledby={headingId}
      className={`space-y-4 rounded-xl border bg-surface p-5 ${progress.isOverdue ? 'border-expense/40' : 'border-gray-200'}`}
    >
      <header className="flex items-start gap-3">
        {/* Chữ cái đầu của chủ nợ — dễ nhận ra khoản nợ khi lướt danh sách */}
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 font-semibold text-accent"
        >
          {debt.creditor.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={headingId} className="font-semibold">
              {debt.creditor}
            </h3>
            <StatusBadge progress={progress} doneLabel={copy.done} />
          </div>
          <p className="text-sm text-gray-500">
            {copy.startedOn} <span className="whitespace-nowrap">{formatDate(debt.startDate)}</span>
            {debt.dueDate && (
              <>
                , hạn trả <span className="whitespace-nowrap">{formatDate(debt.dueDate)}</span>
              </>
            )}
          </p>
          {debt.note && <p className="truncate text-sm text-gray-600">{debt.note}</p>}
          {!progress.isPaidOff &&
            autoPlans.map((plan) => (
              <p key={plan.rule.id} className="mt-0.5 flex items-start gap-1.5 text-sm text-gray-600">
                <CalendarClock size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-gray-400" />
                {/* Bọc chữ trong một span: để trần trong flex thì mỗi đoạn thành một cột, vỡ dòng trên màn hẹp */}
                <span>
                  {debt.direction === 'lent' ? 'Tự thu' : 'Tự trả'}{' '}
                  <span className="font-medium tabular-nums text-gray-900">{formatVND(plan.rule.amount)}</span> ngày {plan.rule.dayOfMonth} hằng tháng
                </span>
              </p>
            ))}
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Sửa ${copy.noun} ${debt.creditor}`}
          className={`grid size-8 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <form action={onDelete}>
          <button
            type="submit"
            aria-label={`Xóa ${copy.noun} ${debt.creditor}`}
            className={`grid size-8 place-items-center rounded-full text-gray-400 hover:bg-expense/10 hover:text-expense ${colorTransition} ${focusRing}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </form>
      </header>

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="text-gray-600">
            {copy.paid} <span className="font-medium tabular-nums text-gray-900">{formatVND(progress.paid)}</span> /{' '}
            <span className="tabular-nums">{formatVND(debt.amount)}</span>
          </span>
          {!progress.isPaidOff && (
            <span className="text-gray-600">
              Còn <span className="text-base font-semibold tabular-nums text-gray-900">{formatVND(progress.remaining)}</span>
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`${copy.progressOf} ${debt.creditor}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-valuetext={`${progress.percent}%`}
          className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
        >
          <div
            className={`h-full rounded-full ${progress.isPaidOff ? 'bg-chart-income' : 'bg-accent'}`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {/* Lịch tự trả / góp: dải tháng, dự kiến xong, hoãn kỳ */}
      {/* Đã trả đủ thì ẩn, trừ khi lần tự trả cuối còn hoãn được (quên hoãn trước ngày đến hạn) */}
      {autoPlans
        .filter((plan) => !progress.isPaidOff || plan.recorded !== null)
        .map((plan) => (
          <PlanSchedule key={plan.rule.id} variant="card" plan={plan} subject={plan.rule.name} onSkip={(action) => onSkip(plan.rule, action)} />
        ))}

      {!progress.isPaidOff && (
        <form action={payAction} className="space-y-2 rounded-lg bg-gray-50 p-3" noValidate>
          <div className="grid items-start gap-2 sm:grid-cols-[1fr_auto_auto]">
            <AmountInput
              name="amount"
              min={1}
              max={progress.remaining}
              step={1000}
              aria-label={`${copy.payAmountFor} ${debt.creditor}`}
              aria-invalid={error !== null}
              aria-describedby={error ? errorId : undefined}
              placeholder={`Số tiền ${copy.pay.toLowerCase()}`}
              defaultValue={error?.amount ?? ''}
              className={`w-full ${controlClass}`}
            />
            <DatePicker name="date" aria-label={`${copy.payDateFor} ${debt.creditor}`} defaultValue={error?.date ?? todayISO()} />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isPending}
                className={`flex-1 rounded bg-accent px-4 py-1.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`}
              >
                {copy.pay}
              </button>
              {/* name/value của nút submit được gửi kèm FormData → parser biết là trả hết */}
              <button
                type="submit"
                name="payAll"
                value="1"
                disabled={isPending}
                className={`flex-1 whitespace-nowrap rounded border border-accent bg-surface px-3 py-1.5 font-medium text-accent hover:bg-accent/10 disabled:opacity-50 ${colorTransition} ${focusRing}`}
              >
                {copy.payAll}
              </button>
            </div>
          </div>
          {error && (
            <p id={errorId} role="alert" className="text-sm text-expense">
              {error.message}
            </p>
          )}
        </form>
      )}

      <EntryHistory
        title={lent ? 'Lịch sử thu nợ' : 'Lịch sử trả nợ'}
        entries={history.map((tx) => ({
          id: tx.id,
          date: tx.date,
          label: tx.adjustsId ? adjustmentLabel(tx, history.find((o) => o.id === tx.adjustsId)) : `${tx.recurringId ? 'Tự ' : ''}${lent ? 'thu' : 'trả'}`.replace(/^./, (c) => c.toUpperCase()),
          // Thu nợ là tiền vào (+), trả nợ là tiền ra (−)
          amount: lent ? tx.amount : -tx.amount,
          // Lần tự trả có ghi chú là tên khoản định kỳ → trùng thông tin, bỏ
          note: tx.recurringId ? undefined : tx.note,
        }))}
        emptyText={
          lent
            ? 'Chưa thu lần nào. Ghi lần thu bằng ô phía trên, hoặc thêm khoản thu nợ định kỳ để app tự ghi mỗi tháng.'
            : 'Chưa trả lần nào. Ghi lần trả bằng ô phía trên, hoặc thêm khoản trả nợ định kỳ để app tự ghi mỗi tháng.'
        }
        // Còn lại sau mỗi lần: số gốc trừ tổng đã trả / thu (amount của trả nợ là số âm)
        running={{ label: lent ? 'Còn' : 'Còn nợ', value: (cumulative) => debt.amount - Math.abs(cumulative) }}
        footnote={`Các lần ${lent ? 'thu' : 'trả'} cũng có trong Chi tiêu. Không sửa được: lần ${lent ? 'thu' : 'trả'} tay ghi sai thì Điều chỉnh (một lần) hoặc xóa ở Chi tiêu, lần tự ${lent ? 'thu' : 'trả'} thì điều chỉnh / hoãn ở đó hoặc ở lịch phía trên.`}
      />

      {editing && (
        <EditDialog title={`Sửa ${copy.noun} ${debt.creditor}`} onClose={() => setEditing(false)}>
          <DebtForm
            initial={debt}
            paid={progress.paid}
            onSubmit={async (input) => {
              const error = await onEdit(input)
              if (!error) startTransition(() => setEditing(false))
              return error
            }}
          />
        </EditDialog>
      )}
    </article>
  )
}
