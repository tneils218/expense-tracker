import { amountSuggestions } from './amount'

describe('amountSuggestions', () => {
  it('nhân lên nghìn / chục nghìn / trăm nghìn / triệu', () => {
    expect(amountSuggestions('15')).toEqual([15_000, 150_000, 1_500_000, 15_000_000])
    expect(amountSuggestions('2')).toEqual([2_000, 20_000, 200_000, 2_000_000])
  })

  it('bỏ gợi ý vượt 1 tỷ; không gợi ý khi rỗng, 0, có ký tự lạ hoặc đã gõ đủ dài', () => {
    expect(amountSuggestions('1500')).toEqual([1_500_000, 15_000_000, 150_000_000])
    expect(amountSuggestions('')).toEqual([])
    expect(amountSuggestions('0')).toEqual([])
    expect(amountSuggestions('1.5')).toEqual([])
    expect(amountSuggestions('150000')).toEqual([])
  })
})
