import type { LucideIcon } from 'lucide-react'
import { colorTransition } from '../lib/styles'

interface Option {
  value: string
  label: string
  icon: LucideIcon
}

interface Props {
  legend: string
  name: string
  options: readonly Option[]
  /** Giá trị chọn sẵn; mặc định là lựa chọn đầu tiên */
  defaultValue?: string | undefined
  /** Báo khi đổi lựa chọn (giá trị vẫn đi theo FormData) — dùng khi lựa chọn làm hiện thêm ô khác */
  onChange?: (value: string) => void
}

/** Nhóm radio hiển thị dạng chip có icon. Không điều khiển (uncontrolled): giá trị đi theo FormData. */
export function ChoiceChips({ legend, name, options, defaultValue, onChange }: Props) {
  const selected = options.some((o) => o.value === defaultValue) ? defaultValue : options[0]?.value
  return (
    <fieldset>
      <legend className="text-sm text-gray-600">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:border-gray-300 has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-on-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-surface ${colorTransition}`}
          >
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === selected}
              onChange={onChange ? () => onChange(value) : undefined}
              className="sr-only"
            />
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
