import { CalendarDays } from 'lucide-react'
import { useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { vi } from 'react-day-picker/locale'
import { formatDate, isoToDate, parseVNDate, todayISO } from '../lib/format'
import { colorTransition, controlClass, focusRing } from '../lib/styles'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const

interface Props {
  /** Tên trường trong FormData; giá trị gửi đi là ISO 'yyyy-mm-dd' (rỗng nếu ngày gõ sai) */
  name: string
  /** ISO 'yyyy-mm-dd' hoặc '' */
  defaultValue: string
  id?: string
  'aria-label'?: string
  /** Thêm class cho khối ngoài (ví dụ mt-1 w-full) */
  className?: string
}

/**
 * Ô ngày tiếng Việt: gõ trực tiếp dd/mm/yyyy, hoặc bấm icon để mở lịch (react-day-picker, locale vi).
 * Không dùng <input type="date">: chữ và định dạng của nó theo ngôn ngữ trình duyệt, trang web không đổi được.
 */
export function DatePicker({ name, defaultValue, id, 'aria-label': ariaLabel, className = '' }: Props) {
  const [text, setText] = useState(defaultValue ? formatDate(defaultValue) : '')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const iso = parseVNDate(text)
  const selected = iso ? isoToDate(iso) : undefined

  const close = () => {
    setOpen(false)
    inputRef.current?.focus()
  }

  // Khi lịch mở: bấm ra ngoài hoặc Esc thì đóng. Ref callback có cleanup (React 19) thay cho useEffect.
  const containerRef = (el: HTMLDivElement | null) => {
    if (!el || !open) return
    const onPointerDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !el.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <input type="hidden" name={name} value={iso ?? ''} />
      <input
        ref={inputRef}
        id={id}
        aria-label={ariaLabel}
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-invalid={text !== '' && iso === null}
        className={`w-full pr-10 tabular-nums ${controlClass}`}
      />
      <button
        type="button"
        aria-label="Mở lịch"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={`absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-gray-500 hover:text-accent ${colorTransition} ${focusRing}`}
      >
        <CalendarDays size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chọn ngày"
          className="absolute top-full left-0 z-20 mt-1 rounded-xl border border-gray-200 bg-surface p-3 shadow-lg"
        >
          <DayPicker
            mode="single"
            locale={vi}
            autoFocus
            selected={selected}
            // Chưa có ngày → bỏ prop, DayPicker tự mở ở tháng hiện tại
            {...(selected ? { defaultMonth: selected } : {})}
            onSelect={(date) => {
              if (date) setText(formatDate(todayISO(date)))
              close()
            }}
            formatters={{
              formatCaption: (month) => `Tháng ${month.getMonth() + 1}, ${month.getFullYear()}`,
              // Lịch Việt Nam viết tắt "T2…T7, CN" (locale mặc định ra "Th 2")
              formatWeekdayName: (day) => WEEKDAYS[day.getDay()] ?? '',
            }}
            footer={
              <button
                type="button"
                onClick={() => {
                  setText(formatDate(todayISO()))
                  close()
                }}
                className={`mt-2 w-full rounded-lg py-1.5 text-sm font-medium text-accent hover:bg-gray-100 ${colorTransition} ${focusRing}`}
              >
                Hôm nay
              </button>
            }
          />
        </div>
      )}
    </div>
  )
}
