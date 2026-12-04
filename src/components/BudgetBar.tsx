import type { BudgetLevel } from '../lib/budget'

const FILL: Record<BudgetLevel, string> = {
  ok: 'bg-accent',
  warning: 'bg-chart-warning',
  over: 'bg-chart-expense',
}

interface Props {
  percent: number
  level: BudgetLevel
  label: string
}

/** Thanh đã dùng / hạn mức; vượt thì đầy thanh (số vượt bao nhiêu nằm ở dòng chữ cạnh bên). */
export function BudgetBar({ percent, level, label }: Props) {
  const width = Math.min(100, percent)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={`${percent}%`}
      className="h-2 overflow-hidden rounded-full bg-gray-100"
    >
      <div className={`h-full rounded-full ${FILL[level]}`} style={{ width: `${width}%` }} />
    </div>
  )
}
