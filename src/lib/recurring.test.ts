import type { Recurring } from '../types/recurring'
import type { Transaction } from '../types/transaction'
import { adjustmentFor, settledTransactions } from './adjust'
import {
  dueOccurrences,
  nextOccurrence,
  parseRecurringForm,
  recurringTotals,
  resumedLastPeriod,
  scheduledDate,
  sortRecurring,
  planOccurrences,
  recurringAutoName,
  ruleRemaining,
  upcomingThisMonth,
  payoffEstimate,
  planTimeline,
  recordedSkip,
  skippedDates,
  skippedLastPeriod,
  unskippedLastPeriod,
} from './recurring'

const rule = (over: Partial<Recurring> = {}): Recurring =>
  ({
    id: 'r1',
    name: 'Tiền nhà',
    kind: 'expense',
    category: 'housing',
    amount: 5_000_000,
    dayOfMonth: 5,
    startMonth: '2026-10',
    lastPeriod: null,
    active: true,
    ...over,
  }) as Recurring
// `as` an toàn trong test: các override chỉ đổi field chung, không phá union.

const form = (fields: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

describe('scheduledDate', () => {
  it('giữ ngày khi tháng đủ dài, kẹp về cuối tháng khi thiếu', () => {
    expect(scheduledDate('2026-12', 5)).toBe('2026-12-05')
    expect(scheduledDate('2026-11', 31)).toBe('2026-11-30')
    expect(scheduledDate('2027-02', 31)).toBe('2027-02-28')
    expect(scheduledDate('2028-02', 30)).toBe('2028-02-29')
  })
})

describe('dueOccurrences', () => {
  it('tạo bù từ tháng bắt đầu tới hôm nay, bỏ tháng chưa tới ngày', () => {
    expect(dueOccurrences(rule(), '2026-12-04')).toEqual([
      { period: '2026-10', date: '2026-10-05' },
      { period: '2026-11', date: '2026-11-05' },
    ])
    expect(dueOccurrences(rule(), '2026-12-05').map((o) => o.period)).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('bắt đầu sau lastPeriod; đã tạo đủ thì rỗng', () => {
    expect(dueOccurrences(rule({ lastPeriod: '2026-11' }), '2026-12-10')).toEqual([{ period: '2026-12', date: '2026-12-05' }])
    expect(dueOccurrences(rule({ lastPeriod: '2026-12' }), '2026-12-31')).toEqual([])
  })

  it('tạm dừng hoặc chưa đến tháng bắt đầu → rỗng', () => {
    expect(dueOccurrences(rule({ active: false }), '2026-12-31')).toEqual([])
    expect(dueOccurrences(rule({ startMonth: '2027-01' }), '2026-12-31')).toEqual([])
  })

  it('lastPeriod trước tháng bắt đầu thì vẫn tính từ tháng bắt đầu', () => {
    expect(dueOccurrences(rule({ lastPeriod: '2026-01', startMonth: '2026-12' }), '2026-12-05')).toEqual([
      { period: '2026-12', date: '2026-12-05' },
    ])
  })
})

describe('nextOccurrence', () => {
  it('ngày đến hạn kế tiếp sau hôm nay', () => {
    expect(nextOccurrence(rule({ lastPeriod: '2026-11' }), '2026-12-04')).toBe('2026-12-05')
    expect(nextOccurrence(rule({ lastPeriod: '2026-12' }), '2026-12-05')).toBe('2027-01-05')
    expect(nextOccurrence(rule({ startMonth: '2027-03' }), '2026-12-05')).toBe('2027-03-05')
    expect(nextOccurrence(rule({ active: false }), '2026-12-05')).toBeNull()
  })
})

describe('resumedLastPeriod', () => {
  it('bỏ qua các tháng tạm dừng, giữ tháng này', () => {
    expect(resumedLastPeriod(rule({ lastPeriod: '2026-08' }), '2026-12-10')).toBe('2026-11')
    expect(resumedLastPeriod(rule({ lastPeriod: '2026-12' }), '2026-12-10')).toBe('2026-12')
    expect(resumedLastPeriod(rule({ startMonth: '2027-02' }), '2026-12-10')).toBeNull()
  })
})

describe('recurringTotals / sortRecurring', () => {
  const salary = rule({ id: 'r2', kind: 'income', source: 'salary', name: 'Lương', amount: 20_000_000, dayOfMonth: 1 } as Partial<Recurring>)
  const paused = rule({ id: 'r3', active: false, amount: 1, dayOfMonth: 1 })

  it('chỉ cộng khoản đang chạy', () => {
    expect(recurringTotals([rule(), salary, paused])).toEqual({ income: 20_000_000, expense: 5_000_000, saving: 0, net: 15_000_000 })
  })

  it('đang chạy trước, rồi theo ngày', () => {
    expect(sortRecurring([paused, rule(), salary]).map((r) => r.id)).toEqual(['r2', 'r1', 'r3'])
  })
})

describe('parseRecurringForm', () => {
  const valid = { kind: 'expense', name: 'Internet', amount: '250000', startDate: '2026-12-10', category: 'housing' }

  it('form hợp lệ → RecurringInput', () => {
    expect(parseRecurringForm(form(valid))).toEqual({
      kind: 'expense',
      category: 'housing',
      name: 'Internet',
      amount: 250000,
      dayOfMonth: 10,
      startMonth: '2026-12',
    })
    expect(parseRecurringForm(form({ ...valid, kind: 'income', source: 'salary', note: 'chuyển khoản' }))).toMatchObject({
      kind: 'income',
      source: 'salary',
      note: 'chuyển khoản',
    })
  })

  it('báo lỗi rõ ràng', () => {
    // "Khác" bắt buộc có tên; danh mục khác thì tự đặt tên
    expect(parseRecurringForm(form({ ...valid, category: 'other', name: ' ' }))).toMatch(/Nhập tên/)
    expect(parseRecurringForm(form({ ...valid, name: '' }))).toMatchObject({ name: 'Nhà ở' })
    expect(parseRecurringForm(form({ ...valid, amount: '0' }))).toBe('Số tiền phải lớn hơn 0')
    // DatePicker gửi '' khi ngày gõ sai
    expect(parseRecurringForm(form({ ...valid, startDate: '' }))).toMatch(/Ngày bắt đầu không hợp lệ/)
    expect(parseRecurringForm(form({ ...valid, category: 'xyz' }))).toBe('Chọn danh mục')
  })
})

describe('upcomingThisMonth', () => {
  it('chỉ lấy khoản còn đến hạn trong tháng này (chưa tới ngày), bỏ khoản tạm dừng / đã tạo / tháng sau', () => {
    const rules = [
      rule({ id: 'a', dayOfMonth: 20, lastPeriod: '2026-11' }), // 20/12 → sắp tới
      rule({ id: 'b', dayOfMonth: 10, lastPeriod: '2026-11' }), // 10/12 → sắp tới
      rule({ id: 'c', dayOfMonth: 1, lastPeriod: '2026-12' }), // tháng này đã tạo → lần tới 01/01
      rule({ id: 'd', dayOfMonth: 15, active: false }),
      rule({ id: 'e', dayOfMonth: 15, startMonth: '2027-01' }), // bắt đầu tháng sau
    ]
    expect(upcomingThisMonth(rules, '2026-12-04').map((x) => [x.rule.id, x.date])).toEqual([
      ['b', '2026-12-10'],
      ['a', '2026-12-20'],
    ])
  })
})

describe('khoản định kỳ trả nợ', () => {
  const payRule = rule({ id: 'p1', name: 'Trả góp xe', category: 'debt', debtId: 'd1', amount: 2_000_000, dayOfMonth: 1 } as Partial<Recurring>)

  it('ghi đúng số định kỳ mỗi tháng; lần cuối chỉ ghi số còn lại rồi báo đã đủ', () => {
    // Từ 10/2026 tới 12/2026: 3 tháng đến hạn, còn nợ 5tr → 2tr, 2tr, 1tr
    expect(planOccurrences(payRule, '2026-12-04', 5_000_000)).toEqual({
      occurrences: [
        { period: '2026-10', date: '2026-10-01', amount: 2_000_000 },
        { period: '2026-11', date: '2026-11-01', amount: 2_000_000 },
        { period: '2026-12', date: '2026-12-01', amount: 1_000_000 },
      ],
      lastPeriod: '2026-12',
      settled: true,
    })
  })

  it('còn nợ nhiều thì chưa dừng; đã trả đủ thì không ghi gì và báo dừng', () => {
    expect(planOccurrences(payRule, '2026-12-04', 50_000_000)).toMatchObject({ settled: false })
    expect(planOccurrences(payRule, '2026-12-04', 0)).toEqual({ occurrences: [], lastPeriod: '2026-12', settled: true })
  })

  it('khoản thường không giới hạn số tiền', () => {
    // Ngày 5 hằng tháng, hôm nay 04/12 → 10 và 11 đã đến hạn
    expect(planOccurrences(rule(), '2026-12-04', null).occurrences.map((o) => o.amount)).toEqual([5_000_000, 5_000_000])
  })

  it('ruleRemaining lấy số còn lại của khoản nợ; khoản nợ đã xóa → 0; khoản thường → null', () => {
    const debts = [{ id: 'd1', direction: 'owe' as const, creditor: 'VPBank', amount: 10_000_000, startDate: '2026-09-01' }]
    const txs = [{ id: 't', kind: 'expense' as const, category: 'debt' as const, debtId: 'd1', amount: 3_000_000, date: '2026-11-01' }]
    const ctx = { debts, transactions: txs, goals: [], contributions: [] }
    expect(ruleRemaining(payRule, ctx, '2026-12-04')).toBe(7_000_000)
    expect(ruleRemaining(payRule, { ...ctx, debts: [] }, '2026-12-04')).toBe(0)
    expect(ruleRemaining(rule(), ctx, '2026-12-04')).toBeNull()
  })

  it('form: "Trả nợ" bắt buộc chọn khoản nợ', () => {
    const base = { kind: 'expense', name: 'Trả góp xe', amount: '2000000', startDate: '2026-12-01', category: 'debt' }
    expect(parseRecurringForm(form(base))).toBe('Chọn khoản nợ cần trả')
    expect(parseRecurringForm(form({ ...base, debtId: 'd1' }))).toMatchObject({ category: 'debt', debtId: 'd1' })
    expect(parseRecurringForm(form({ kind: 'income', name: 'Hùng trả', amount: '500000', startDate: '2026-12-01', source: 'debt', debtId: 'l1' }))).toMatchObject({
      source: 'debt',
      debtId: 'l1',
    })
  })
})

describe('khoản định kỳ tiết kiệm', () => {
  const saveRule = rule({ id: 's1', name: 'Để dành', kind: 'saving', goalId: 'g1', amount: 3_000_000, dayOfMonth: 1 } as Partial<Recurring>)
  const goals = [{ id: 'g1', name: 'Quỹ dự phòng', target: 10_000_000 }]
  const contributions = [{ id: 'c1', goalId: 'g1', amount: 2_000_000, date: '2026-09-01' }]

  it('số còn được góp = mục tiêu − đã để dành; mục tiêu đã xóa → 0', () => {
    const ctx = { debts: [], transactions: [], goals, contributions }
    expect(ruleRemaining(saveRule, ctx, '2026-12-04')).toBe(8_000_000)
    expect(ruleRemaining(saveRule, { ...ctx, goals: [] }, '2026-12-04')).toBe(0)
  })

  it('góp không vượt số còn thiếu; đạt mục tiêu thì báo dừng', () => {
    // 10, 11, 12 đến hạn; còn thiếu 8tr → 3tr, 3tr, 2tr
    expect(planOccurrences(saveRule, '2026-12-04', 8_000_000)).toMatchObject({
      occurrences: [{ amount: 3_000_000 }, { amount: 3_000_000 }, { amount: 2_000_000 }],
      settled: true,
    })
  })

  it('tổng định kỳ tách riêng phần để dành; còn lại mỗi tháng đã trừ phần này', () => {
    const salary = rule({ id: 'r9', kind: 'income', source: 'salary', amount: 15_000_000 } as Partial<Recurring>)
    expect(recurringTotals([salary, rule(), saveRule])).toEqual({ income: 15_000_000, expense: 5_000_000, saving: 3_000_000, net: 7_000_000 })
  })

  it('không nằm trong nhắc "chưa tính vào thu / chi"; form bắt buộc chọn mục tiêu', () => {
    expect(upcomingThisMonth([rule({ kind: 'saving', goalId: 'g1', dayOfMonth: 20, lastPeriod: '2026-11' } as Partial<Recurring>)], '2026-12-04')).toEqual([])
    // Không có ô tên: tên khoản lấy theo mục tiêu được chọn
    const base = { kind: 'saving', amount: '3000000', startDate: '2026-12-01' }
    const names = { goals: new Map([['g1', 'Quỹ dự phòng']]) }
    expect(parseRecurringForm(form(base), names)).toBe('Chọn mục tiêu tiết kiệm')
    expect(parseRecurringForm(form({ ...base, goalId: 'g9' }), names)).toBe('Chọn mục tiêu tiết kiệm')
    expect(parseRecurringForm(form({ ...base, goalId: 'g1' }), names)).toEqual({
      kind: 'saving',
      goalId: 'g1',
      name: 'Quỹ dự phòng',
      amount: 3_000_000,
      dayOfMonth: 1,
      startMonth: '2026-12',
    })
  })
})

describe('recurringAutoName', () => {
  it('tên theo danh mục / nguồn / khoản nợ; "Khác" thì không có', () => {
    const debts = new Map([['d1', 'VPBank']])
    expect(recurringAutoName({ kind: 'expense', category: 'housing' })).toBe('Nhà ở')
    expect(recurringAutoName({ kind: 'income', source: 'salary' })).toBe('Lương')
    expect(recurringAutoName({ kind: 'expense', category: 'debt', debtId: 'd1' }, { debts })).toBe('Trả nợ VPBank')
    expect(recurringAutoName({ kind: 'income', source: 'debt', debtId: 'd1' }, { debts })).toBe('Thu nợ VPBank')
    expect(recurringAutoName({ kind: 'expense', category: 'other' })).toBeNull()
    expect(recurringAutoName({ kind: 'income', source: 'other' })).toBeNull()
  })

  it('form "Trả nợ" tự đặt tên theo khoản nợ', () => {
    const fd = form({ kind: 'expense', amount: '2000000', startDate: '2026-12-01', category: 'debt', debtId: 'd1' })
    expect(parseRecurringForm(fd, { debts: new Map([['d1', 'VPBank']]) })).toMatchObject({ name: 'Trả nợ VPBank' })
  })
})

describe('hoãn kỳ', () => {
  // Trả nợ ngày 25, hôm nay 04/12, tháng 11 đã ghi
  const debtRule = rule({ dayOfMonth: 25, startMonth: '2026-11', lastPeriod: '2026-11' })
  const today = '2026-12-04'

  it('hoãn kỳ tới → kỳ đó coi như đã xử lý, lần tới dời sang tháng sau', () => {
    expect(skippedLastPeriod(debtRule, today)).toBe('2026-12')
    const skipped = { ...debtRule, lastPeriod: '2026-12' }
    expect(nextOccurrence(skipped, today)).toBe('2027-01-25')
    expect(dueOccurrences(skipped, '2026-12-25')).toEqual([])
    expect(skippedDates(skipped, [], today)).toEqual(['2026-12-25'])
    // Hoãn thêm một kỳ nữa
    expect(skippedLastPeriod(skipped, today)).toBe('2027-01')
    expect(skippedDates({ ...debtRule, lastPeriod: '2027-01' }, [], today)).toEqual(['2026-12-25', '2027-01-25'])
  })

  it('tháng này đã ghi rồi → hoãn kỳ của tháng sau', () => {
    expect(skippedLastPeriod(rule({ dayOfMonth: 1, startMonth: '2026-11', lastPeriod: '2026-12' }), today)).toBe('2027-01')
  })

  it('bỏ hoãn: lùi một tháng, không lùi quá tháng bắt đầu', () => {
    expect(unskippedLastPeriod({ ...debtRule, lastPeriod: '2026-12' })).toBe('2026-11')
    expect(unskippedLastPeriod(rule({ startMonth: '2026-12', lastPeriod: '2026-12' }))).toBeNull()
  })

  it('không nhầm là hoãn khi tháng đó đã có lần ghi (đổi ngày lặp lại sau khi ghi)', () => {
    const edited = rule({ id: 'r1', dayOfMonth: 25, startMonth: '2026-11', lastPeriod: '2026-12' })
    expect(skippedDates(edited, [{ recurringId: 'r1', date: '2026-12-02' }], today)).toEqual([])
    expect(skippedDates(edited, [{ recurringId: 'khac', date: '2026-12-02' }], today)).toEqual(['2026-12-25'])
  })

  it('tạm dừng thì không hoãn được', () => {
    expect(skippedLastPeriod({ ...debtRule, active: false }, today)).toBeNull()
  })
})

describe('payoffEstimate', () => {
  const debtRule = rule({ amount: 5_000_000, dayOfMonth: 25, startMonth: '2026-11', lastPeriod: '2026-11' })
  it('còn 60tr, mỗi tháng 5tr → 12 lần, lần cuối 25/11/2027', () => {
    expect(payoffEstimate(debtRule, 60_000_000, '2026-12-04')).toEqual({ count: 12, date: '2027-11-25' })
  })
  it('lẻ thì làm tròn lên; hoãn một kỳ thì dời một tháng', () => {
    expect(payoffEstimate(debtRule, 12_000_000, '2026-12-04')).toEqual({ count: 3, date: '2027-02-25' })
    expect(payoffEstimate({ ...debtRule, lastPeriod: '2026-12' }, 12_000_000, '2026-12-04')).toEqual({ count: 3, date: '2027-03-25' })
  })
  it('đã đủ, khoản thường hoặc tạm dừng → null', () => {
    expect(payoffEstimate(debtRule, 0, '2026-12-04')).toBeNull()
    expect(payoffEstimate(debtRule, null, '2026-12-04')).toBeNull()
    expect(payoffEstimate({ ...debtRule, active: false }, 5, '2026-12-04')).toBeNull()
  })
})

describe('planTimeline', () => {
  const debtRule = rule({ id: 'r1', amount: 5_000_000, dayOfMonth: 25, startMonth: '2026-10', lastPeriod: '2026-11' })
  const records = [
    { recurringId: 'r1', date: '2026-10-25', amount: 5_000_000 },
    { recurringId: 'r1', date: '2026-11-25', amount: 5_000_000 },
    { recurringId: 'khac', date: '2026-11-25', amount: 1 },
  ]
  const today = '2026-12-04'
  const states = (t: { items: { period: string; state: string }[] }) => t.items.map((i) => `${i.period}:${i.state}`)

  it('kỳ đã trả, lần tới, các kỳ sắp tới và kỳ xong (kỳ cuối chỉ phần còn lại)', () => {
    const t = planTimeline(debtRule, 12_000_000, records, today)
    expect(states(t)).toEqual(['2026-10:done', '2026-11:done', '2026-12:next', '2027-01:planned', '2027-02:final'])
    expect(t.items.at(-1)?.amount).toBe(2_000_000)
    expect(t.hidden).toBe(0)
  })

  it('kỳ đang hoãn nằm trước lần tới', () => {
    const t = planTimeline({ ...debtRule, lastPeriod: '2026-12' }, 10_000_000, records, today)
    expect(states(t)).toEqual(['2026-10:done', '2026-11:done', '2026-12:skipped', '2027-01:next', '2027-02:final'])
  })

  it('dài thì lược ở giữa, vẫn hiện kỳ xong', () => {
    const t = planTimeline(debtRule, 60_000_000, [], today)
    expect(states(t)).toEqual(['2026-12:next', '2027-01:planned', '2027-02:planned', '2027-03:planned', '2027-11:final'])
    expect(t.hidden).toBe(7)
  })

  it('khoản thường: không có kỳ xong; tạm dừng: chỉ còn lịch sử', () => {
    expect(states(planTimeline(debtRule, null, [], today, { upcoming: 3 }))).toEqual(['2026-12:next', '2027-01:planned', '2027-02:planned'])
    expect(states(planTimeline({ ...debtRule, active: false }, 5, records, today))).toEqual(['2026-10:done', '2026-11:done'])
  })
})

describe('hoãn kỳ đã tự ghi', () => {
  const debtRule = rule({ id: 'r1', name: 'Trả nợ Nam', category: 'debt', debtId: 'd1', amount: 4_000_000, dayOfMonth: 25, startMonth: '2026-11', lastPeriod: '2026-12' } as Partial<Recurring>)
  const nov: Transaction = { id: 't11', kind: 'expense', category: 'debt', debtId: 'd1', amount: 4_000_000, date: '2026-11-25', recurringId: 'r1' }
  const dec: Transaction = { id: 't12', kind: 'expense', category: 'debt', debtId: 'd1', amount: 4_000_000, date: '2026-12-25', recurringId: 'r1' }
  const salary: Transaction = { id: 's12', kind: 'income', source: 'salary', amount: 15_000_000, date: '2026-12-25', recurringId: 'r2' }
  const reversal = { ...adjustmentFor(dec, -4_000_000), id: 'a12' } as Transaction

  it('kỳ gần nhất đã ghi còn hoãn được tới trước ngày đến hạn kỳ sau', () => {
    const txs = [nov, dec, salary]
    expect(recordedSkip(debtRule, txs, 8_000_000, '2026-12-26')).toEqual({ tx: dec, amount: 4_000_000, skipped: false, until: '2027-01-25' })
    expect(recordedSkip(debtRule, txs, 8_000_000, '2027-01-24')?.tx).toBe(dec)
    // Tới ngày đến hạn kỳ sau thì chốt
    expect(recordedSkip(debtRule, txs, 8_000_000, '2027-01-25')).toBeNull()
    // Chưa ghi lần nào / tiết kiệm → không có
    expect(recordedSkip(debtRule, [salary], 8_000_000, '2026-12-26')).toBeNull()
    expect(recordedSkip(rule({ kind: 'saving', goalId: 'g1' } as Partial<Recurring>), txs, 1, '2026-12-26')).toBeNull()
  })

  it('đã hoàn lại → chỉ còn bỏ hoãn; bỏ hoãn không ghi vượt số nợ còn lại', () => {
    const txs = [nov, dec, reversal, salary]
    expect(recordedSkip(debtRule, txs, 12_000_000, '2026-12-26')).toEqual({ tx: dec, amount: 4_000_000, skipped: true, until: '2027-01-25' })
    expect(recordedSkip(debtRule, txs, 3_000_000, '2026-12-26')).toBeNull()
    expect(recordedSkip({ ...debtRule, category: 'housing' } as Recurring, txs, null, '2026-12-26')?.skipped).toBe(true)
  })

  it('kỳ đã điều chỉnh số tiền thì không hoãn nữa', () => {
    const partial = { ...adjustmentFor(dec, -500_000), id: 'p12' } as Transaction
    expect(recordedSkip(debtRule, [nov, dec, partial], 8_000_000, '2026-12-26')).toBeNull()
  })

  it('dải lịch: kỳ đã hoàn lại hiện là hoãn, lương cùng ngày không ảnh hưởng', () => {
    const t = planTimeline(debtRule, 12_000_000, settledTransactions([nov, dec, reversal, salary]), '2026-12-26')
    expect(t.items.map((i) => `${i.period}:${i.state}`)).toEqual(['2026-11:done', '2026-12:skipped', '2027-01:next', '2027-02:planned', '2027-03:final'])
  })
})
