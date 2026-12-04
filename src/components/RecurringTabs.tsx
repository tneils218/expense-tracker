import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { formatDate, formatVND } from '../lib/format'
import { RECURRING_KIND_LABELS } from '../lib/labels'
import type { AutoPlan } from '../lib/recurring'
import { colorTransition } from '../lib/styles'
import type { Recurring, RecurringRecord, SkipAction } from '../types/recurring'
import { PlanSchedule } from './PlanSchedule'

interface Props {
  rule: Recurring
  plan: AutoPlan
  /** Các lần đã tự ghi, mới nhất trước */
  records: readonly RecurringRecord[]
  onSkip: (action: SkipAction) => Promise<void>
  /** Form sửa (tab đầu) */
  children: ReactNode
}

type Tab = 'edit' | 'history'

/**
 * Nội dung hộp thoại sửa khoản định kỳ: tab loại hiện tại (form sửa) và tab Lịch sử
 * (lịch các kỳ, hoãn / bỏ hoãn, các lần đã tự ghi). Cả hai panel luôn gắn trong DOM để đổi tab
 * không mất phần đang sửa dở.
 */
export function RecurringTabs({ rule, plan, records, onSkip, children }: Props) {
  const [tab, setTab] = useState<Tab>('edit')
  const id = useId()
  const tabs: readonly { value: Tab; label: string }[] = [
    { value: 'edit', label: RECURRING_KIND_LABELS[rule.kind] },
    { value: 'history', label: 'Lịch sử' },
  ]
  const verb = rule.kind === 'saving' ? 'góp' : rule.kind === 'income' ? 'thu' : 'trả'
  const sign = rule.kind === 'saving' ? '' : rule.kind === 'income' ? '+' : '−'
  const color = rule.kind === 'saving' ? 'text-accent' : rule.kind === 'income' ? 'text-income' : 'text-expense'

  // Mũi tên trái / phải đổi tab, focus theo (mẫu tablist của WAI-ARIA)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const next: Tab = e.key === 'Home' ? 'edit' : e.key === 'End' ? 'history' : tab === 'edit' ? 'history' : 'edit'
    setTab(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Phần" onKeyDown={onKeyDown} className="grid grid-cols-2 rounded-lg bg-gray-100 p-1">
        {tabs.map((t) => {
          const selected = tab === t.value
          return (
            <button
              key={t.value}
              id={`${id}-tab-${t.value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${id}-panel-${t.value}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.value)}
              className={`rounded-md py-2 text-center text-sm font-medium focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${colorTransition} ${
                selected ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`${id}-panel-edit`} aria-labelledby={`${id}-tab-edit`} hidden={tab !== 'edit'}>
        {children}
      </div>

      <div role="tabpanel" id={`${id}-panel-history`} aria-labelledby={`${id}-tab-history`} hidden={tab !== 'history'} className="space-y-4">
        <PlanSchedule plan={plan} subject={rule.name} onSkip={onSkip} />
        <section aria-labelledby={`${id}-records`}>
          <h3 id={`${id}-records`} className="text-sm font-semibold text-gray-700">
            Đã tự {verb} ({records.length})
          </h3>
          {records.length === 0 ? (
            <p className="mt-1 text-sm text-gray-500">Chưa có lần nào.</p>
          ) : (
            <ul className="mt-1 divide-y divide-gray-100">
              {records.map((r) => (
                <li key={r.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                  <span className="text-gray-600">{formatDate(r.date)}</span>
                  <span className={`font-medium tabular-nums ${color}`}>
                    {sign}
                    {formatVND(r.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-gray-500">Ghi sai thì sửa hoặc xóa ở dòng đó trong Chi tiêu; xóa lần tự ghi = hoãn kỳ đó.</p>
        </section>
      </div>
    </div>
  )
}
