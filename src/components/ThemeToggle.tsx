import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { createElement } from 'react'
import { useTheme } from '../hooks/useTheme'
import { colorTransition } from '../lib/styles'
import type { ThemePreference } from '../lib/theme'

const OPTIONS: readonly { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Sáng', icon: Sun },
  { value: 'dark', label: 'Tối', icon: Moon },
  { value: 'system', label: 'Theo hệ thống', icon: Monitor },
]

/** Chọn giao diện sáng / tối / theo máy: 3 radio thật, hiển thị như công tắc icon nhỏ. */
export function ThemeToggle() {
  const [preference, setPreference] = useTheme()
  return (
    <fieldset>
      <legend className="sr-only">Giao diện</legend>
      <div className="flex rounded-full bg-gray-100 p-0.5">
        {OPTIONS.map((o) => {
          const checked = preference === o.value
          return (
            <label
              key={o.value}
              title={o.label}
              className={`grid size-6 cursor-pointer sm:size-7 place-items-center rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${colorTransition} ${
                checked ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <input
                type="radio"
                name="theme"
                value={o.value}
                checked={checked}
                onChange={() => setPreference(o.value)}
                className="sr-only"
              />
              {createElement(o.icon, { size: 15, 'aria-hidden': true })}
              <span className="sr-only">{o.label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
