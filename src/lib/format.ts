const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export function formatVND(amount: number): string {
  return vnd.format(amount)
}

/** 'yyyy-mm' của một ngày ISO, dùng để lọc theo tháng */
export function toMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7)
}

/** Ngày hôm nay theo giờ máy, dạng 'yyyy-mm-dd'.
 *  Không dùng toISOString(): nó trả ngày UTC, ở VN (UTC+7) trước 7h sáng sẽ ra hôm qua. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Số tiền rút gọn cho trục biểu đồ: 950k, 13 tr, 2,5 tỷ */
export function formatCompactVND(amount: number): string {
  const abs = Math.abs(amount)
  const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  if (abs >= 1e9) return `${fmt(amount / 1e9)} tỷ`
  if (abs >= 1e6) return `${fmt(amount / 1e6)} tr`
  if (abs >= 1e3) return `${fmt(amount / 1e3)}k`
  return fmt(amount)
}

/** Tiêu đề nhóm ngày: "Hôm nay", "Hôm qua", "Thứ Sáu, 4 tháng 12" (thêm năm nếu khác năm nay) */
export function formatDayHeading(isoDate: string, today: string = todayISO()): string {
  if (isoDate === today) return 'Hôm nay'
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  const [ty, tm, td] = today.split('-').map(Number)
  const yesterday = new Date(ty ?? 1970, (tm ?? 1) - 1, (td ?? 1) - 1)
  if (date.getTime() === yesterday.getTime()) return 'Hôm qua'
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(y === ty ? {} : { year: 'numeric' }),
  }).format(date)
}

/** Ngày ngắn: '2026-12-05' → '05/12/2026' */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return `${d}/${m}/${y}`
}

/**
 * Ngày người dùng gõ kiểu Việt Nam → ISO 'yyyy-mm-dd'; sai hoặc không có thật → null.
 * Nhận '4/12/2026', '04-12-2026', '04.12.2026'. Năm phải đủ 4 chữ số.
 */
export function parseVNDate(text: string): string | null {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim())
  if (!match) return null
  const [, d = '', m = '', y = ''] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d))
  // new Date tự "tràn" ngày (31/02 → 03/03) → so lại để loại ngày không có thật
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1 || date.getDate() !== Number(d)) return null
  return todayISO(date)
}

/** ISO 'yyyy-mm-dd' → Date theo giờ máy (không dùng new Date(iso): nó hiểu là UTC) */
export function isoToDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}
