import { useRef, useState, type InputHTMLAttributes } from 'react'
import { amountSuggestions } from '../lib/amount'
import { formatVND } from '../lib/format'
import { colorTransition, focusRing } from '../lib/styles'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'onInput'> & {
  name: string
}

/**
 * Ô nhập số tiền có gợi ý: gõ "15" → chip 15.000 · 150.000 · 1.500.000…; bấm chip là điền.
 * Ô nhập vẫn uncontrolled (giá trị đi theo FormData, React reset form như bình thường);
 * component chỉ theo dõi chữ đã gõ để tính gợi ý.
 */
export function AmountInput({ className, defaultValue, ...inputProps }: Props) {
  const [raw, setRaw] = useState(typeof defaultValue === 'string' ? defaultValue : '')
  // Phần tử DOM giữ trong ref (không phải state): ta ghi trực tiếp .value khi bấm gợi ý.
  const inputRef = useRef<HTMLInputElement | null>(null)

  // Ref callback có cleanup (React 19): nghe sự kiện reset của form để xóa gợi ý cũ.
  const ref = (el: HTMLInputElement | null) => {
    inputRef.current = el
    const form = el?.form
    if (!form) return undefined
    const onReset = () => setRaw('')
    form.addEventListener('reset', onReset)
    return () => form.removeEventListener('reset', onReset)
  }

  const suggestions = amountSuggestions(raw)
  const value = Number(raw)

  const pick = (amount: number) => {
    const input = inputRef.current
    if (!input) return
    input.value = String(amount)
    setRaw(String(amount))
    input.focus()
  }

  return (
    <div className="space-y-1.5">
      <input
        ref={ref}
        type="number"
        inputMode="numeric"
        defaultValue={defaultValue}
        onInput={(e) => setRaw(e.currentTarget.value)}
        className={className}
        {...inputProps}
      />
      {suggestions.length > 0 ? (
        <div role="group" aria-label="Gợi ý số tiền" className="flex flex-wrap gap-1.5">
          {suggestions.map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => pick(amount)}
              className={`rounded-full bg-gray-100 px-2.5 py-1 text-sm tabular-nums text-gray-700 hover:bg-accent/10 hover:text-accent ${colorTransition} ${focusRing}`}
            >
              {amount.toLocaleString('vi-VN')}
            </button>
          ))}
        </div>
      ) : (
        // Ô number hiện "1500000" khó đọc → hiện lại dạng có dấu chấm
        value >= 1_000 && <p className="text-sm tabular-nums text-gray-500">{formatVND(value)}</p>
      )}
    </div>
  )
}
