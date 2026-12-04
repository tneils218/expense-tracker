import { act, renderHook } from '@testing-library/react'
import { useLocalStorage } from './useLocalStorage'

const isNumberArray = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => typeof x === 'number')

describe('useLocalStorage', () => {
  beforeEach(() => localStorage.clear())

  it('đọc giá trị có sẵn và ghi lại khi đổi', () => {
    localStorage.setItem('k', '[1,2]')
    const { result } = renderHook(() => useLocalStorage('k', [] as number[], isNumberArray))
    expect(result.current[0]).toEqual([1, 2])

    act(() => result.current[1]((prev) => [...prev, 3]))
    expect(localStorage.getItem('k')).toBe('[1,2,3]')
  })

  it('fallback khi JSON hỏng hoặc sai kiểu', () => {
    localStorage.setItem('bad', '{not json')
    localStorage.setItem('wrong', '["a"]')
    expect(renderHook(() => useLocalStorage('bad', [0])).result.current[0]).toEqual([0])
    expect(renderHook(() => useLocalStorage('wrong', [0], isNumberArray)).result.current[0]).toEqual([0])
  })
})
