import type { ReactNode } from 'react'

/** Chú giải: hình chữ nhật cho cột, đoạn thẳng cho đường (giống dấu trên biểu đồ). */
export function Legend({ items }: { items: readonly { label: string; color: string; shape: 'rect' | 'line' }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={item.shape === 'rect' ? 'size-2.5 rounded-sm' : 'h-0.5 w-4 rounded-full'}
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export interface TooltipRow {
  label: string
  value: string
  color: string
}

/** Tooltip: số là phần nổi bật, tên chuỗi đi sau; khóa màu bằng đoạn thẳng ngắn. */
export function ChartTooltip({ x, width, title, rows, footer }: {
  x: number
  width: number
  title: string
  rows: readonly TooltipRow[]
  footer?: ReactNode
}) {
  const boxWidth = 200
  // Giữ tooltip trong khung: lật sang trái khi gần mép phải.
  const left = x + 12 + boxWidth > width ? Math.max(0, x - 12 - boxWidth) : x + 12
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-2 z-10 rounded-md border border-gray-200 bg-surface px-3 py-2 text-sm shadow-[0_4px_16px_rgb(29_43_38/0.08)]"
      style={{ left, width: boxWidth }}
    >
      <p className="mb-1 text-gray-500">{title}</p>
      <ul className="space-y-0.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="font-semibold tabular-nums text-gray-900">{r.value}</span>
            <span className="text-gray-500">{r.label}</span>
          </li>
        ))}
      </ul>
      {footer && <div className="mt-1 border-t border-gray-100 pt-1 text-gray-600">{footer}</div>}
    </div>
  )
}

/** Bảng số liệu thay thế: giá trị nào trên biểu đồ cũng đọc được mà không cần rê chuột. */
export function ChartTable({ caption, headers, rows }: {
  caption: string
  headers: readonly string[]
  rows: readonly (readonly string[])[]
}) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer rounded text-gray-600 hover:text-gray-900">Xem bảng số liệu</summary>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-gray-500">
            <tr>
              {headers.map((h, i) => (
                <th key={h} scope="col" className={`py-1 font-medium ${i > 0 ? 'text-right' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={i} className={`py-1 ${i > 0 ? 'text-right tabular-nums' : ''}`}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
