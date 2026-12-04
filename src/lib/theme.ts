// Giao diện sáng / tối. Lựa chọn lưu trong localStorage; "system" = theo cài đặt của máy.
// Áp dụng bằng <html data-theme="light|dark"> — src/index.css đổi giá trị token theo thuộc tính này.
// index.html có một đoạn script nhỏ làm việc tương tự TRƯỚC khi vẽ trang để không bị nháy trắng.

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type Theme = 'light' | 'dark'

/** Key localStorage — phải trùng với script trong index.html */
export const THEME_KEY = 'theme'

function isThemePreference(v: unknown): v is ThemePreference {
  return typeof v === 'string' && (THEME_PREFERENCES as readonly string[]).includes(v)
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): Theme {
  if (preference === 'system') return systemDark ? 'dark' : 'light'
  return preference
}

export function getThemePreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_KEY)
  return isThemePreference(stored) ? stored : 'system'
}

// matchMedia không có trong jsdom (test) → coi như máy để chế độ sáng
const darkQuery = (): MediaQueryList | undefined => window.matchMedia?.('(prefers-color-scheme: dark)')

function applyTheme(): void {
  document.documentElement.dataset.theme = resolveTheme(getThemePreference(), darkQuery()?.matches ?? false)
}

const listeners = new Set<() => void>()

export function setThemePreference(preference: ThemePreference): void {
  // "system" là mặc định → xóa key thay vì lưu
  if (preference === 'system') localStorage.removeItem(THEME_KEY)
  else localStorage.setItem(THEME_KEY, preference)
  applyTheme()
  for (const listener of listeners) listener()
}

/** Cho useSyncExternalStore. Đổi ở tab khác (sự kiện storage) cũng cập nhật. */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return
    applyTheme()
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Gọi một lần khi khởi động: áp dụng theme và theo dõi máy đổi sáng/tối (khi đang chọn "system"). */
export function initTheme(): void {
  applyTheme()
  darkQuery()?.addEventListener('change', applyTheme)
}
