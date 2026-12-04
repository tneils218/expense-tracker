import { History } from 'lucide-react'
import { formatDate, formatVND, toMonthKey } from '../lib/format'
import { focusRing } from '../lib/styles'

export interface HistoryEntry {
  id: string
  date: string
  /** "Tự trả", "Trả", "Tự góp", "Rút"… */
  label: string
  /** Số có dấu: dương = vào (góp, thu nợ), âm = ra (rút, trả nợ) */
  amount: number
  note?: string | undefined
}

interface Props {
  /** "Lịch sử trả nợ", "Lịch sử góp và rút"… */
  title: string
  entries: readonly HistoryEntry[]
  /** Chữ khi chưa có lần nào: nói cách để có lần đầu tiên */
  emptyText: string
  /** Ghi chú chung dưới danh sách (ví dụ nhập sai thì sửa thế nào) */
  footnote?: string
  /** Số dư sau mỗi lần, tính từ tổng cộng dồn (theo thời gian) của `amount`: "Số dư 4.000.000 ₫", "Còn nợ …" */
  running?: { label: string; value: (cumulative: number) => number }
}

/** Màu theo chiều tiền, luôn kèm dấu + / − (không chỉ dựa vào màu) */
function amountText(amount: number): { text: string; className: string } {
  return amount > 0
    ? { text: `+${formatVND(amount)}`, className: 'text-income' }
    : { text: `−${formatVND(-amount)}`, className: 'text-gray-900' }
}

/**
 * Lịch sử riêng của một khoản nợ / cho vay / mục tiêu, nhóm theo tháng (mới nhất trước) kèm tổng tháng.
 * Chỉ để tra cứu: không sửa / xóa; nhập sai thì ghi thêm một lần bù lại (footnote nói cách).
 * Thu gọn mặc định; chưa có lần nào thì vẫn hiện để người dùng biết chỗ tra cứu.
 */
export function EntryHistory({ title, entries, emptyText, footnote, running }: Props) {
  // Số dư sau từng lần: cộng dồn theo thời gian (cũ → mới), cùng ngày giữ thứ tự đầu vào
  const after = new Map<string, number>()
  let cumulative = 0
  for (const e of entries.toSorted((a, b) => a.date.localeCompare(b.date))) {
    cumulative += e.amount
    if (running) after.set(e.id, running.value(cumulative))
  }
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
                    return (
                      <li key={e.id} className="flex items-center gap-3 py-1.5">
                        <span className="w-12 shrink-0 tabular-nums text-gray-500">{formatDate(e.date).slice(0, 5)}</span>
                        <span className="min-w-0 flex-1 truncate text-gray-600">
                          {e.label}
                          {e.note && <span className="text-gray-400"> — {e.note}</span>}
                        </span>
                        <span className="text-right">
                          <span className={`block font-medium tabular-nums ${amount.className}`}>{amount.text}</span>
                          {running && after.has(e.id) && (
                            <span className="block text-xs tabular-nums text-gray-500">
                              {running.label} {formatVND(after.get(e.id) ?? 0)}
                            </span>
                          )}
                        </span>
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
