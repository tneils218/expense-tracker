import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useElementWidth } from '../../hooks/useElementWidth'
import { linear, niceTicks } from '../../lib/chartScale'
import { formatCompactVND, formatVND } from '../../lib/format'
import { ChartTable, ChartTooltip, Legend, type TooltipRow } from './ChartParts'

interface Props {
  /** Cộng dồn tháng này, tới hôm nay */
  current: readonly number[]
  /** Cộng dồn tháng trước, cả tháng */
  previous: readonly number[]
  /** Số ngày của tháng này (trục x) */
  days: number
}

const HEIGHT = 200
const M = { top: 12, right: 52, bottom: 26, left: 44 }
const CURRENT = 'var(--color-chart-expense)'
const PREVIOUS = 'var(--color-chart-prev)'

const linePath = (values: readonly number[], x: (i: number) => number, y: (v: number) => number) =>
  values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(v)}`).join('')

/** Chi tiêu cộng dồn theo ngày: tháng này so với tháng trước. Crosshair dò theo ngày. */
export function SpendingTrendChart({ current, previous, days }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [day, setDay] = useState<number | null>(null) // chỉ số 0-based

  const span = Math.max(days, previous.length)
  const max = Math.max(0, ...current, ...previous)
  const ticks = niceTicks(max)
  const x = linear(0, Math.max(1, span - 1), M.left, width - M.right)
  const y = linear(0, ticks.at(-1) || 1, HEIGHT - M.bottom, M.top)
  const lastIndex = current.length - 1
  const lastValue = current[lastIndex] ?? 0

  const pickDay = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - box.left) / box.width) * (span - 1))
    setDay(Math.max(0, Math.min(span - 1, i)))
  }
  const onKey = (e: KeyboardEvent<SVGRectElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    setDay((d) => Math.max(0, Math.min(span - 1, (d ?? lastIndex) + step)))
  }

  const rows: TooltipRow[] = []
  if (day !== null) {
    const cur = current[day]
    const prev = previous[day]
    if (cur !== undefined) rows.push({ label: 'Tháng này', value: formatVND(cur), color: CURRENT })
    if (prev !== undefined) rows.push({ label: 'Tháng trước', value: formatVND(prev), color: PREVIOUS })
  }

  return (
    <div className="space-y-3">
      <Legend
        items={[
          { label: 'Tháng này', color: CURRENT, shape: 'line' },
          { label: 'Tháng trước', color: PREVIOUS, shape: 'line' },
        ]}
      />
      <div ref={ref} className="relative">
        <svg width={width} height={HEIGHT} role="group" aria-label="Biểu đồ chi tiêu cộng dồn theo ngày" className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? 'var(--color-chart-axis)' : 'var(--color-chart-grid)'}
                shapeRendering="crispEdges"
              />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-gray-500 text-xs tabular-nums">
                {formatCompactVND(t)}
              </text>
            </g>
          ))}
          {[1, 10, 20, span].map((d) => (
            <text key={d} x={x(d - 1)} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-500 text-xs">
              {`Ngày ${d}`}
            </text>
          ))}

          {previous.length > 0 && (
            <path d={linePath(previous, x, y)} fill="none" stroke={PREVIOUS} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}
          {current.length > 0 && (
            <>
              {/* Lớp phủ 10% dưới đường tháng này */}
              <path
                d={`${linePath(current, x, y)}L${x(lastIndex)},${y(0)}L${x(0)},${y(0)}Z`}
                fill={CURRENT}
                fillOpacity={0.1}
              />
              <path d={linePath(current, x, y)} fill="none" stroke={CURRENT} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(lastIndex)} cy={y(lastValue)} r={4} fill={CURRENT} stroke="var(--color-surface)" strokeWidth={2} />
              {/* Nhãn trực tiếp ở điểm cuối — chỉ một nhãn, cho chuỗi chính */}
              <text x={x(lastIndex) + 8} y={y(lastValue)} dy="0.32em" className="fill-gray-900 text-xs font-semibold">
                {formatCompactVND(lastValue)}
              </text>
            </>
          )}

          {day !== null && (
            <g pointerEvents="none">
              <line x1={x(day)} x2={x(day)} y1={M.top} y2={HEIGHT - M.bottom} stroke="var(--color-gray-400)" shapeRendering="crispEdges" />
              {previous[day] !== undefined && (
                <circle cx={x(day)} cy={y(previous[day])} r={4} fill={PREVIOUS} stroke="var(--color-surface)" strokeWidth={2} />
              )}
              {current[day] !== undefined && (
                <circle cx={x(day)} cy={y(current[day])} r={4} fill={CURRENT} stroke="var(--color-surface)" strokeWidth={2} />
              )}
            </g>
          )}

          {/* Lớp bắt chuột: crosshair tìm ngày gần nhất, không cần chạm trúng đường */}
          <rect
            x={M.left}
            y={M.top}
            width={Math.max(0, width - M.left - M.right)}
            height={HEIGHT - M.top - M.bottom}
            fill="transparent"
            tabIndex={0}
            role="img"
            aria-label="Dùng phím mũi tên trái phải để xem từng ngày"
            className="outline-none focus-visible:stroke-accent focus-visible:stroke-2"
            onPointerMove={pickDay}
            onPointerLeave={() => setDay(null)}
            onFocus={() => setDay(lastIndex >= 0 ? lastIndex : 0)}
            onBlur={() => setDay(null)}
            onKeyDown={onKey}
          />
        </svg>
        {day !== null && rows.length > 0 && <ChartTooltip x={x(day)} width={width} title={`Ngày ${day + 1}`} rows={rows} />}
      </div>
      <ChartTable
        caption="Chi tiêu cộng dồn theo ngày"
        headers={['Ngày', 'Tháng này', 'Tháng trước']}
        rows={Array.from({ length: span }, (_, i) => [
          `Ngày ${i + 1}`,
          current[i] === undefined ? '' : formatVND(current[i]),
          previous[i] === undefined ? '' : formatVND(previous[i]),
        ])}
      />
    </div>
  )
}
