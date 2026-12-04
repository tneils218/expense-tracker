import { History, Lock, X } from 'lucide-react'
import { formatDate, formatVND, toMonthKey } from '../lib/format'
import { colorTransition, focusRing } from '../lib/styles'

export interface HistoryEntry {
  id: string
  date: string
  /** "Tự trả", "Trả", "Tự góp", "Rút"… */
  label: string
  /** Số có dấu: dương = vào (góp, thu nợ), âm = ra (rút, trả nợ) */
  amount: number
  note?: string | undefined
  /** Có = hiện nút xóa lần này */
  onDelete?: (() => Promise<void>) | undefined
  /** Có = hiện khóa kèm lý do không xóa lẻ được (khi không có onDelete) */
  lockedReason?: string | undefined
}

interface Props {
  /** "Lịch sử trả nợ", "Lịch sử góp và rút"… */
  title: string
  entries: readonly HistoryEntry[]
  /** Chữ khi chưa có lần nào: nói cách để có lần đầu tiên */
  emptyText: string
  /** Ghi chú chung dưới danh sách (ví dụ vì sao không xóa lẻ được) */
  footnote?: string
}

/** Màu theo chiều tiền, luôn kèm dấu + / − (không chỉ dựa vào màu) */
function amountText(amount: number): { text: string; className: string } {
  return amount > 0
    ? { text: `+${formatVND(amount)}`, className: 'text-income' }
    : { text: `−${formatVND(-amount)}`, className: 'text-gray-900' }
}

/**
 * Lịch sử riêng của một khoản nợ / cho vay / mục tiêu, nhóm theo tháng (mới nhất trước) kèm tổng tháng.
 * Thu gọn mặc định; chưa có lần nào thì vẫn hiện để người dùng biết chỗ tra cứu.
 */
export function EntryHistory({ title, entries, emptyText, footnote }: Props) {
  const sorted = entries.toSorted((a, b) => b.date.localeCompare(a.date))
  const months: { month: string; items: HistoryEntry[] }[] = []
  for (const entry of sorted) {
    const month = toMonthKey(entry.date)
    const last = months.at(-1)
    if (last?.month === month) last.items.push(entry)
    else months.push({ month, items: [entry] })
  }

  return (
    <details className="group text-sm">
      <summary
        className={`flex cursor-pointer list-none items-center gap-1.5 rounded text-gray-600 hover:text-gray-900 ${focusRing} [&::-webkit-details-marker]:hidden`}
      >
        <History size={14} aria-hidden="true" className="shrink-0" />
        {title} ({entries.length})
        <span aria-hidden="true" className="text-gray-400 transition-transform group-open:rotate-90 motion-reduce:transition-none">
          ›
        </span>
      </summary>

      {entries.length === 0 ? (
        <p className="mt-2 text-gray-500">{emptyText}</p>
      ) : (
        <div className="mt-2 space-y-3">
          {months.map(({ month, items }) => {
            const [year, m] = month.split('-')
            const total = amountText(items.reduce((sum, e) => sum + e.amount, 0))
            return (
              <section key={month} aria-label={`Tháng ${m}/${year}`}>
                <h4 className="flex items-baseline justify-between border-b border-gray-200 pb-1 text-xs font-medium text-gray-500">
                  <span>
                    Tháng {m}/{year}
                  </span>
                  <span className="tabular-nums">
                    {items.length} lần, {total.text}
                  </span>
                </h4>
                <ul className="divide-y divide-gray-100">
                  {items.map((e) => {
                    const amount = amountText(e.amount)
                    const spoken = `${e.label} ${formatVND(Math.abs(e.amount))} ngày ${formatDate(e.date)}`
                    return (
                      <li key={e.id} className="flex items-center gap-3 py-1.5">
                        <span className="w-12 shrink-0 tabular-nums text-gray-500">{formatDate(e.date).slice(0, 5)}</span>
                        <span className="min-w-0 flex-1 truncate text-gray-600">
                          {e.label}
                          {e.note && <span className="text-gray-400"> — {e.note}</span>}
                        </span>
                        <span className={`font-medium tabular-nums ${amount.className}`}>{amount.text}</span>
                        {e.onDelete ? (
                          <form action={e.onDelete}>
                            <button
                              type="submit"
                              aria-label={`Xóa lần ${spoken}`}
                              className={`grid size-7 place-items-center rounded-full text-gray-400 hover:bg-expense/10 hover:text-expense ${colorTransition} ${focusRing}`}
                            >
                              <X size={14} aria-hidden="true" />
                            </button>
                          </form>
                        ) : e.lockedReason ? (
                          <span
                            role="img"
                            aria-label={`Không xóa được lần ${spoken}: ${e.lockedReason}`}
                            title={e.lockedReason}
                            className="grid size-7 cursor-help place-items-center text-gray-300"
                          >
                            <Lock size={13} aria-hidden="true" />
                          </span>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
          {footnote && <p className="text-xs text-gray-500">{footnote}</p>}
        </div>
      )}
    </details>
  )
}
