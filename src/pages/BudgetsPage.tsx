import { createElement, startTransition, useState } from 'react'
import { BudgetBar } from '../components/BudgetBar'
import { BudgetForm } from '../components/BudgetForm'
import { BudgetStatusText } from '../components/BudgetStatusText'
import { EditDialog } from '../components/EditDialog'
import { budgetRows, budgetTotals, type BudgetRow } from '../lib/budget'
import { monthLabel } from '../lib/dashboard'
import { formatVND, todayISO, toMonthKey } from '../lib/format'
import { CATEGORY_ICONS } from '../lib/icons'
import { CATEGORY_LABELS } from '../lib/labels'
import { colorTransition, focusRing } from '../lib/styles'
import type { Budget } from '../types/budget'
import type { RegularExpenseCategory, Transaction } from '../types/transaction'

interface Props {
  budgets: readonly Budget[]
  transactions: readonly Transaction[]
  onSave: (category: RegularExpenseCategory, amount: number) => Promise<string | null>
  onRemove: (id: string) => Promise<string | null>
}

export function BudgetsPage({ budgets, transactions, onSave, onRemove }: Props) {
  const month = toMonthKey(todayISO())
  const rows = budgetRows(budgets, transactions, month)
  const totals = budgetTotals(rows)
  const [editing, setEditing] = useState<BudgetRow | null>(null)
  const close = () => startTransition(() => setEditing(null))

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Ngân sách · Quản lý chi tiêu</title>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Ngân sách {monthLabel(month).toLowerCase()}</h1>
        <p className="text-gray-600">
          Đặt hạn mức chi mỗi tháng cho từng danh mục. Hạn mức áp dụng cho mọi tháng; số đã chi tính lại từ đầu mỗi tháng.
        </p>
      </div>

      {totals && (
        <section aria-label="Tổng ngân sách" className="space-y-3 rounded-xl border border-gray-200 bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-gray-600">
              Đã chi <span className="text-2xl font-semibold tabular-nums text-gray-900">{formatVND(totals.spent)}</span> /{' '}
              <span className="tabular-nums">{formatVND(totals.limit)}</span>
            </p>
            <BudgetStatusText status={totals} />
          </div>
          <BudgetBar percent={totals.percent} level={totals.level} label="Đã chi trên tổng hạn mức" />
          <p className="text-sm text-gray-500">Chỉ tính các danh mục đã đặt hạn mức. Trả nợ không tính vào ngân sách.</p>
        </section>
      )}

      <section aria-labelledby="budget-list" className="rounded-xl border border-gray-200 bg-surface px-5">
        <h2 id="budget-list" className="sr-only">
          Hạn mức theo danh mục
        </h2>
        <ul className="divide-y divide-gray-100">
          {rows.map((row) => {
            const label = CATEGORY_LABELS[row.category]
            return (
              <li key={row.category} className="flex items-center gap-3 py-4">
                <span aria-hidden="true" className="hidden size-10 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-600 sm:grid">
                  {createElement(CATEGORY_ICONS[row.category], { size: 18, strokeWidth: 1.75 })}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-medium">{label}</p>
                  {row.status ? (
                    <>
                      <BudgetBar percent={row.status.percent} level={row.status.level} label={`Đã chi ${label} trên hạn mức`} />
                      <BudgetStatusText status={row.status} />
                    </>
                  ) : (
                    <p className="text-sm text-gray-500">Chưa đặt hạn mức</p>
                  )}
                </div>
                {/* Cột riêng, li căn items-center → số tiền nằm giữa cả khối chữ bên trái */}
                <p className="shrink-0 text-right text-sm tabular-nums">
                  <span className="block font-medium text-gray-900">{formatVND(row.spent)}</span>
                  {row.status && <span className="block text-gray-500">/ {formatVND(row.status.limit)}</span>}
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(row)}
                  aria-label={row.budget ? `Sửa hạn mức ${label}` : `Đặt hạn mức ${label}`}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-sm font-medium ${colorTransition} ${focusRing} ${
                    row.budget
                      ? 'border-gray-200 text-gray-700 hover:bg-gray-100'
                      : 'border-accent text-accent hover:bg-accent/10'
                  }`}
                >
                  {row.budget ? 'Sửa' : 'Đặt'}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {editing && (
        <EditDialog title={`Hạn mức ${CATEGORY_LABELS[editing.category]}`} onClose={() => setEditing(null)}>
          <BudgetForm
            current={editing.budget?.amount ?? null}
            onSave={async (amount) => {
              const error = await onSave(editing.category, amount)
              if (!error) close()
              return error
            }}
            onRemove={
              editing.budget
                ? async () => {
                    const id = editing.budget?.id
                    const error = id ? await onRemove(id) : null
                    if (!error) close()
                    return error
                  }
                : undefined
            }
          />
        </EditDialog>
      )}
    </div>
  )
}
