import { Repeat } from 'lucide-react'
import { createElement, type ReactNode } from 'react'
import { formatVND } from '../lib/format'
import { transactionIcon } from '../lib/icons'
import type { Transaction } from '../types/transaction'

interface Props {
  tx: Transaction
  label: string
  /** Dòng phụ dưới nhãn (ghi chú, ngày…) */
  detail?: string | undefined
  /** Nút thao tác bên phải (ví dụ Xóa) */
  action?: ReactNode
}

/** Một dòng giao dịch: icon danh mục trong vòng tròn nhuộm theo thu/chi, nhãn, số tiền có dấu. */
export function TransactionRow({ tx, label, detail, action }: Props) {
  const isExpense = tx.kind === 'expense'
  // Ảnh hưởng tới số dư: thu cộng, chi trừ. Dòng điều chỉnh có thể âm (giảm khoản chi → số dư tăng).
  const signed = isExpense ? -tx.amount : tx.amount
  // Dòng điều chỉnh: chữ màu trung tính để không lẫn với giao dịch thật
  const amountColor = tx.adjustsId !== undefined ? 'text-gray-600' : isExpense ? 'text-expense' : 'text-income'
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span
        aria-hidden="true"
        className={`grid size-9 shrink-0 place-items-center rounded-full ${
          isExpense ? 'bg-expense/10 text-expense' : 'bg-income/10 text-income'
        }`}
      >
        {/* createElement: icon tra từ bảng tĩnh (lib/icons), không phải component tạo mới mỗi lần render */}
        {createElement(transactionIcon(tx), { size: 18, strokeWidth: 1.75 })}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-medium">
          <span className="line-clamp-2 sm:truncate">{label}</span>
          {tx.recurringId && (
            <span title="Tự tạo từ khoản định kỳ" className="shrink-0 text-gray-400">
              <Repeat size={14} aria-hidden="true" />
              <span className="sr-only">(định kỳ)</span>
            </span>
          )}
        </p>
        {detail && <p className="truncate text-sm text-gray-500">{detail}</p>}
      </div>
      <span className={`shrink-0 font-medium tabular-nums ${amountColor}`}>
        {signed < 0 ? '−' : '+'}
        {formatVND(Math.abs(tx.amount))}
      </span>
      {action}
    </div>
  )
}
