import { formatCompactVND } from './format'
import { linear, niceTicks } from './chartScale'

describe('chartScale', () => {
  it('niceTicks cho mốc tròn bao trọn max', () => {
    expect(niceTicks(25_000_000)).toEqual([0, 10_000_000, 20_000_000, 30_000_000])
    expect(niceTicks(830_000)).toEqual([0, 500_000, 1_000_000]) // 830k/4 = 207,5k > 200k → bước 500k
    expect(niceTicks(0)).toEqual([0])
  })

  it('linear', () => {
    expect(linear(0, 10, 100, 0)(5)).toBe(50)
  })

  it('formatCompactVND', () => {
    expect(formatCompactVND(950_000)).toBe('950k')
    expect(formatCompactVND(12_500_000)).toBe('12,5 tr')
    expect(formatCompactVND(2_000_000_000)).toBe('2 tỷ')
  })
})
