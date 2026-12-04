import { parseEntryEdit } from './entryEdit'

const form = (fields: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

describe('parseEntryEdit', () => {
  it('số tiền > 0, ngày ISO, ghi chú tùy chọn', () => {
    expect(parseEntryEdit(form({ amount: '50000', date: '2026-12-01', note: '' }), 500_000)).toEqual({ amount: 50_000, date: '2026-12-01' })
    expect(parseEntryEdit(form({ amount: '50000', date: '2026-12-01', note: 'Ăn trưa' }), 500_000)).toEqual({ amount: 50_000, date: '2026-12-01', note: 'Ăn trưa' })
    expect(parseEntryEdit(form({ amount: '0', date: '2026-12-01' }), 500_000)).toMatch(/bấm Xóa/)
    expect(parseEntryEdit(form({ amount: '50000', date: '' }), 500_000)).toMatch(/Ngày không hợp lệ/)
  })

  it('giới hạn: lần trả nợ không tăng quá số còn lại, lần góp không giảm quá số dư', () => {
    expect(parseEntryEdit(form({ amount: '7000000', date: '2026-12-01' }), 5_000_000, { maxIncrease: 1_000_000 })).toMatch(/tăng thêm được tối đa 1\.000\.000/)
    expect(parseEntryEdit(form({ amount: '6000000', date: '2026-12-01' }), 5_000_000, { maxIncrease: 1_000_000 })).toEqual({ amount: 6_000_000, date: '2026-12-01' })
    expect(parseEntryEdit(form({ amount: '500000', date: '2026-12-01' }), 2_000_000, { maxDecrease: 1_000_000 })).toMatch(/giảm được tối đa 1\.000\.000/)
  })
})
