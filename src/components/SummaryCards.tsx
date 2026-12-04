import { formatVND } from '../lib/format'
import type { Summary } from '../lib/summary'

interface Props {
  summary: Summary
}

/** Một dải tổng kết có vạch chia (không phải 3 card giống hệt nhau). Mobile: mỗi dòng một chỉ số. */
export function SummaryCards({ summary }: Props) {
  const items = [
    { label: 'Tổng thu', value: `+${formatVND(summary.income)}`, className: 'text-income' },
    { label: 'Tổng chi', value: `−${formatVND(summary.expense)}`, className: 'text-expense' },
    // Chỉ hiện khi có góp / rút: tiền để dành không phải chi tiêu nhưng đã trừ khỏi số dư
    ...(summary.saved !== 0
      ? [{ label: 'Để dành', value: `${summary.saved > 0 ? '−' : '+'}${formatVND(Math.abs(summary.saved))}`, className: 'text-accent' }]
      : []),
    {
      label: 'Số dư',
      value: `${summary.balance < 0 ? '−' : ''}${formatVND(Math.abs(summary.balance))}`,
      className: summary.balance < 0 ? 'text-expense' : 'text-gray-900',
    },
  ]

  return (
    <dl className={`grid divide-y divide-gray-100 rounded-xl border border-gray-200 bg-surface sm:divide-x sm:divide-y-0 ${items.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
      {items.map((c) => (
        <div key={c.label} className="flex items-baseline justify-between gap-3 px-5 py-3 sm:block sm:py-4">
          <dt className="text-sm text-gray-500">{c.label}</dt>
          <dd className={`text-lg font-semibold tabular-nums sm:mt-1 sm:text-xl ${c.className}`}>{c.value}</dd>
        </div>
      ))}
    </dl>
  )
}
