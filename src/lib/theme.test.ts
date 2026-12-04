import { getThemePreference, resolveTheme, setThemePreference, subscribeTheme } from './theme'

describe('theme', () => {
  it('resolveTheme: system theo máy, còn lại giữ nguyên', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
  })

  it('lưu lựa chọn, áp dụng lên <html>, báo cho subscriber', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)
    expect(getThemePreference()).toBe('system')

    setThemePreference('dark')
    expect(getThemePreference()).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(listener).toHaveBeenCalledTimes(1)

    setThemePreference('system')
    expect(localStorage.getItem('theme')).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('light') // jsdom: máy "sáng"
    unsubscribe()
  })

  it('giá trị lạ trong localStorage → system', () => {
    localStorage.setItem('theme', 'tim')
    expect(getThemePreference()).toBe('system')
  })
})
