import type { CategoryFilter, Filters as FilterValues } from '../lib/filter'
import { monthLabel } from '../lib/dashboard'
import { CATEGORY_LABELS, SOURCE_LABELS } from '../lib/labels'
import { parseFilters } from '../lib/filter'
import { colorTransition, controlClass, focusRing } from '../lib/styles'
import { EXPENSE_CATEGORIES, INCOME_SOURCES } from '../types/transaction'

interface Props {
  value: FilterValues
  months: readonly string[]
  onChange: (next: FilterValues) => void
}

// Tái dùng parser của URL để thu hẹp string từ <select> về CategoryFilter.
function toCategory(raw: string): CategoryFilter | null {
  return parseFilters(`?category=${encodeURIComponent(raw)}`).category
}

export function Filters({ value, months, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Lọc theo tháng"
        value={value.month ?? ''}
        onChange={(e) => onChange({ ...value, month: e.target.value || null })}
        className={`min-w-36 flex-1 text-sm sm:flex-none ${controlClass}`}
      >
        <option value="">Tất cả tháng</option>
        {/* Giữ tháng đang chọn trong danh sách kể cả khi không còn giao dịch nào */}
        {[...new Set([...(value.month ? [value.month] : []), ...months])].map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>

      <select
        aria-label="Lọc theo danh mục"
        value={value.category ?? ''}
        onChange={(e) => onChange({ ...value, category: toCategory(e.target.value) })}
        className={`min-w-36 flex-1 text-sm sm:flex-none ${controlClass}`}
      >
        <option value="">Tất cả danh mục</option>
        <optgroup label="Chi">
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={`expense:${c}`}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </optgroup>
        <optgroup label="Thu">
          {INCOME_SOURCES.map((s) => (
            <option key={s} value={`income:${s}`}>
              {SOURCE_LABELS[s]}
            </option>
          ))}
        </optgroup>
        <optgroup label="Để dành">
          <option value="saving">Tiết kiệm</option>
        </optgroup>
      </select>

      {(value.month || value.category) && (
        <button
          type="button"
          onClick={() => onChange({ month: null, category: null })}
          className={`rounded px-1 text-sm text-accent hover:underline ${colorTransition} ${focusRing}`}
        >
          Xóa bộ lọc
        </button>
      )}
    </div>
  )
}
