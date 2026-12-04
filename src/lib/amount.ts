// Gợi ý số tiền khi gõ: người Việt hay gõ tắt ("15" nghĩa là 15 nghìn hoặc 150 nghìn…).

const MULTIPLIERS = [1_000, 10_000, 100_000, 1_000_000] as const
const MAX_SUGGESTION = 1_000_000_000
/** Gõ dài hơn thế này thì coi là đã nhập đủ số, không gợi ý nữa */
const MAX_SHORTHAND_DIGITS = 4

/** "15" → [15.000, 150.000, 1.500.000, 15.000.000]; chuỗi rỗng / 0 / quá dài → [] */
export function amountSuggestions(raw: string): number[] {
  const digits = raw.trim()
  if (!/^\d+$/.test(digits) || digits.length > MAX_SHORTHAND_DIGITS) return []
  const n = Number(digits)
  if (n === 0) return []
  return MULTIPLIERS.map((m) => n * m).filter((v) => v <= MAX_SUGGESTION)
}
