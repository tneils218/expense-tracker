import { useState } from 'react'
import { useElementWidth } from '../../hooks/useElementWidth'
import { columnPath, linear, niceTicks } from '../../lib/chartScale'
import { monthLabel, type MonthFlow } from '../../lib/dashboard'
import { formatCompactVND, formatVND } from '../../lib/format'
import { ChartTable, ChartTooltip, Legend } from './ChartParts'

interface Props {
  data: readonly MonthFlow[]
}

const HEIGHT = 220
const M = { top: 12, right: 4, bottom: 26, left: 44 }
const INCOME = 'var(--color-chart-income)'
const EXPENSE = 'var(--color-chart-expense)'

/** Thu và chi theo tháng — cột đôi, một trục, hai chuỗi (có chú giải). */
export function CashflowChart({ data }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const max = Math.max(0, ...data.flatMap((d) => [d.income, d.expense]))
  const ticks = niceTicks(max)
  const top = ticks.at(-1) ?? 0
  const y = linear(0, top || 1, HEIGHT - M.bottom, M.top)
  const plotW = width - M.left - M.right
  const band = plotW / Math.max(1, data.length)
  const barW = Math.min(24, (band * 0.6 - 2) / 2) // ≤ 24px, 2px khe giữa hai cột
  const activeRow = active === null ? undefined : data[active]

  return (
    <div className="space-y-3">
      <Legend
        items={[
          { label: 'Thu', color: INCOME, shape: 'rect' },
          { label: 'Chi', color: EXPENSE, shape: 'rect' },
        ]}
      />
      <div ref={ref} className="relative" onPointerLeave={() => setActive(null)}>
        <svg width={width} height={HEIGHT} role="group" aria-label="Biểu đồ thu và chi theo tháng" className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? 'var(--color-chart-axis)' : 'var(--color-chart-grid)'}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-gray-500 text-xs tabular-nums">
                {formatCompactVND(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const cx = M.left + band * i + band / 2
            const label = monthLabel(d.month)
            return (
              <g key={d.month}>
                {active === i && (
                  <rect x={cx - band / 2 + 2} y={M.top} width={band - 4} height={HEIGHT - M.top - M.bottom} rx={6} className="fill-gray-100" />
                )}
                {d.income > 0 && (
                  <path d={columnPath(cx - barW - 1, y(d.income), barW, y(0) - y(d.income))} fill={INCOME} />
                )}
                {d.expense > 0 && <path d={columnPath(cx + 1, y(d.expense), barW, y(0) - y(d.expense))} fill={EXPENSE} />}
                <text x={cx} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-500 text-xs">
                  {`T${Number(d.month.slice(5))}`}
                </text>
                {/* Vùng bắt chuột/bàn phím cả cột tháng, lớn hơn dấu */}
                <rect
                  x={cx - band / 2}
                  y={M.top}
                  width={band}
                  height={HEIGHT - M.top}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${label}: thu ${formatVND(d.income)}, chi ${formatVND(d.expense)}`}
                  className="outline-none focus-visible:stroke-accent focus-visible:stroke-2"
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              </g>
            )
          })}
        </svg>
        {activeRow && active !== null && (
          <ChartTooltip
            x={M.left + band * active + band / 2}
            width={width}
            title={monthLabel(activeRow.month)}
            rows={[
              { label: 'Thu', value: formatVND(activeRow.income), color: INCOME },
              { label: 'Chi', value: formatVND(activeRow.expense), color: EXPENSE },
            ]}
            footer={`Chênh lệch ${activeRow.income - activeRow.expense >= 0 ? '+' : '−'}${formatVND(Math.abs(activeRow.income - activeRow.expense))}`}
          />
        )}
      </div>
      <ChartTable
        caption="Thu và chi theo tháng"
        headers={['Tháng', 'Thu', 'Chi']}
        rows={data.map((d) => [monthLabel(d.month), formatVND(d.income), formatVND(d.expense)])}
      />
    </div>
  )
}
