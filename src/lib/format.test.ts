import { formatVND, toMonthKey, formatDate, parseVNDate } from './format'

describe('formatVND', () => {
  it('định dạng tiền VND', () => {
    expect(formatVND(150000)).toMatch(/150\.000/)
  })
})

describe('toMonthKey', () => {
  it('cắt ra yyyy-mm', () => {
    expect(toMonthKey('2026-12-03')).toBe('2026-12')
  })
})

describe('parseVNDate / formatDate', () => {
  it('đọc ngày kiểu Việt Nam', () => {
    expect(parseVNDate('04/12/2026')).toBe('2026-12-04')
    expect(parseVNDate(' 4-1-2027 ')).toBe('2027-01-04')
    expect(parseVNDate('29.02.2028')).toBe('2028-02-29')
  })
  it('ngày sai hoặc không có thật → null', () => {
    expect(parseVNDate('31/02/2026')).toBeNull()
    expect(parseVNDate('2026-12-04')).toBeNull()
    expect(parseVNDate('4/12/26')).toBeNull()
    expect(parseVNDate('')).toBeNull()
  })
  it('formatDate là chiều ngược lại', () => {
    expect(formatDate('2026-12-04')).toBe('04/12/2026')
    expect(parseVNDate(formatDate('2026-01-31'))).toBe('2026-01-31')
  })
})
