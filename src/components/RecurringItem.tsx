import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { createElement, startTransition as startOutsideTransition, useState, useTransition } from 'react'
import { formatDate, formatVND } from '../lib/format'
import { recurringIcon } from '../lib/icons'
import { CATEGORY_LABELS, SOURCE_LABELS } from '../lib/labels'
import { colorTransition, focusRing } from '../lib/styles'
import type { Recurring, RecurringInput } from '../types/recurring'
import { EditDialog } from './EditDialog'
import { RecurringForm } from './RecurringForm'

interface Props {
  rule: Recurring
  /** Ngày tạo giao dịch tiếp theo; null khi tạm dừng */
  next: string | null
  onToggle: () => Promise<void>
  onDelete: () => Promise<void>
  /** Lưu bản sửa; trả về thông báo lỗi hoặc null */
  onEdit: (input: RecurringInput) => Promise<string | null>
}

const iconButton = `grid size-8 shrink-0 place-items-center sm:size-9 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 ${colorTransition} ${focusRing}`

/** Một khoản định kỳ: icon, tên, lịch, số tiền có dấu, nút tạm dừng/tiếp tục và xóa. */
export function RecurringItem({ rule, next, onToggle, onDelete, onEdit }: Props) {
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const isExpense = rule.kind === 'expense'
  const group = isExpense ? CATEGORY_LABELS[rule.category] : SOURCE_LABELS[rule.source]
  const amountText = `${isExpense ? '−' : '+'}${formatVND(rule.amount)}`
  const amountColor = isExpense ? 'text-expense' : 'text-income'

  return (
    <div className={`flex items-center gap-2 py-3 sm:gap-3 ${rule.active ? '' : 'opacity-60'}`}>
      <span
        aria-hidden="true"
        className={`hidden size-10 shrink-0 sm:grid place-items-center rounded-full ${
          !rule.active ? 'bg-gray-100 text-gray-500' : isExpense ? 'bg-expense/10 text-expense' : 'bg-income/10 text-income'
        }`}
      >
        {createElement(recurringIcon(rule), { size: 18, strokeWidth: 1.75 })}
      </span>
      {/* Mobile: số tiền cùng hàng với tên (tự xuống dòng nếu chật).
          Từ sm: số tiền ở cột riêng bên phải, li căn items-center → nằm giữa cả khối chữ. */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="min-w-0 truncate font-medium">{rule.name}</p>
          <span className={`font-medium tabular-nums sm:hidden ${amountColor}`}>{amountText}</span>
        </div>
        <p className="text-sm text-gray-500">
          {group}, ngày {rule.dayOfMonth} hằng tháng
        </p>
        <p className="text-sm text-gray-500">{next ? `Lần tới: ${formatDate(next)}` : 'Đang tạm dừng'}</p>
      </div>
      <span className={`hidden shrink-0 font-medium tabular-nums sm:block ${amountColor}`}>{amountText}</span>
      <button
        type="button"
        disabled={isPending}
        aria-label={`Sửa ${rule.name}`}
        title="Sửa"
        onClick={() => setEditing(true)}
        className={iconButton}
      >
        <Pencil size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={isPending}
        aria-label={`${rule.active ? 'Tạm dừng' : 'Tiếp tục'} ${rule.name}`}
        title={rule.active ? 'Tạm dừng' : 'Tiếp tục'}
        onClick={() => startTransition(onToggle)}
        className={iconButton}
      >
        {rule.active ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
      </button>
      <button
        type="button"
        disabled={isPending}
        aria-label={`Xóa ${rule.name}`}
        title="Xóa"
        onClick={() => startTransition(onDelete)}
        className={`${iconButton} hover:text-expense`}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>

      {editing && (
        <EditDialog title={`Sửa ${rule.name}`} onClose={() => setEditing(false)}>
          <RecurringForm
            initial={rule}
            onSubmit={async (input) => {
              const error = await onEdit(input)
              if (!error) startOutsideTransition(() => setEditing(false))
              return error
            }}
          />
        </EditDialog>
      )}
    </div>
  )
}
