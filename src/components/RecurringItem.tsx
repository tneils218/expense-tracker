import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { createElement, startTransition as startOutsideTransition, useState, useTransition } from 'react'
import { formatDate, formatVND } from '../lib/format'
import { recurringIcon } from '../lib/icons'
import { CATEGORY_LABELS, SOURCE_LABELS } from '../lib/labels'
import { colorTransition, focusRing } from '../lib/styles'
import type { DebtOption } from '../lib/debt'
import type { GoalOption } from '../lib/goals'
import type { AutoPlan } from '../lib/recurring'
import type { NewTarget, Recurring, RecurringInput, RecurringRecord, SkipAction } from '../types/recurring'
import { EditDialog } from './EditDialog'
import { RecurringForm } from './RecurringForm'
import { RecurringTabs } from './RecurringTabs'

interface Props {
  rule: Recurring
  /** Lịch đã tính: lần tới (null khi tạm dừng), kỳ đang hoãn, dự kiến xong — hiện ở tab Lịch sử */
  plan: AutoPlan
  /** Các lần đã tự ghi, mới nhất trước — hiện ở tab Lịch sử */
  records: readonly RecurringRecord[]
  /** Hoãn / bỏ hoãn kỳ tới, hoặc kỳ đã tự ghi */
  onSkip: (action: SkipAction) => Promise<void>
  onToggle: () => Promise<void>
  onDelete: () => Promise<void>
  /** Lưu bản sửa; trả về thông báo lỗi hoặc null */
  onEdit: (input: RecurringInput, newTarget?: NewTarget) => Promise<string | null>
  /** Tên khoản nợ (trả / thu nợ định kỳ) hoặc mục tiêu (tiết kiệm định kỳ) */
  targetName?: string | undefined
  /** Khoản nợ đã trả / thu đủ, hoặc mục tiêu đã đạt → khoản định kỳ đã tự dừng */
  settled?: boolean
  /** Lựa chọn cho form sửa */
  debtOptions?: readonly DebtOption[]
  goalOptions?: readonly GoalOption[]
}

const iconButton = `grid size-8 shrink-0 place-items-center sm:size-9 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 ${colorTransition} ${focusRing}`

/** Một khoản định kỳ: icon, tên, lịch, số tiền có dấu, nút tạm dừng/tiếp tục và xóa. */
export function RecurringItem({
  rule,
  plan,
  records,
  onSkip,
  onToggle,
  onDelete,
  onEdit,
  targetName,
  settled = false,
  debtOptions = [],
  goalOptions = [],
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const look = (() => {
    switch (rule.kind) {
      case 'expense':
        return { group: CATEGORY_LABELS[rule.category], done: 'Đã trả xong, ngừng tự trả', sign: '−', color: 'text-expense', badge: 'bg-expense/10 text-expense' }
      case 'income':
        return { group: SOURCE_LABELS[rule.source], done: 'Đã thu đủ, ngừng tự thu', sign: '+', color: 'text-income', badge: 'bg-income/10 text-income' }
      case 'saving':
        // Không phải thu / chi → không dấu ±, màu nhấn của app
        return { group: 'Tiết kiệm', done: 'Đã đạt mục tiêu, ngừng tự góp', sign: '', color: 'text-accent', badge: 'bg-accent/10 text-accent' }
      default: {
        const unreachable: never = rule
        return unreachable
      }
    }
  })()
  // Tên khoản tiết kiệm chính là tên mục tiêu → không lặp lại tên mục tiêu ở dòng phụ
  const group = targetName && targetName !== rule.name ? `${look.group} ${targetName}` : look.group
  // Tên tự đặt ("Nhà ở", "Trả nợ VPBank") trùng dòng phụ → dòng phụ chỉ còn lịch
  const schedule = group === rule.name ? `Ngày ${rule.dayOfMonth} hằng tháng` : `${group}, ngày ${rule.dayOfMonth} hằng tháng`
  const { next } = plan
  const status = next ? `Lần tới: ${formatDate(next)}` : settled ? look.done : 'Đang tạm dừng'
  const amountText = `${look.sign}${formatVND(rule.amount)}`
  const amountColor = look.color

  return (
    <div className={`flex items-center gap-2 py-3 sm:gap-3 ${rule.active ? '' : 'opacity-60'}`}>
      <span
        aria-hidden="true"
        className={`hidden size-10 shrink-0 sm:grid place-items-center rounded-full ${
          !rule.active ? 'bg-gray-100 text-gray-500' : look.badge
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
          {schedule}
        </p>
        <p className="text-sm text-gray-500">{status}</p>
      </div>
      <span className={`hidden shrink-0 font-medium tabular-nums sm:block ${amountColor}`}>{amountText}</span>
      <button
        type="button"
        disabled={isPending}
        aria-label={`Sửa ${rule.name}`}
        title="Sửa, lịch sử và hoãn kỳ"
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
          <RecurringTabs rule={rule} plan={plan} records={records} onSkip={onSkip}>
            <RecurringForm
              initial={rule}
              debts={debtOptions}
              goals={goalOptions}
              onSubmit={async (input, newTarget) => {
                const error = await (newTarget ? onEdit(input, newTarget) : onEdit(input))
                if (!error) startOutsideTransition(() => setEditing(false))
                return error
              }}
            />
          </RecurringTabs>
        </EditDialog>
      )}
    </div>
  )
}
