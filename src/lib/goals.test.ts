import type { GoalContribution, SavingsGoal } from '../types/goal'
import { contributionsOf, goalProgress, parseContributionForm, parseGoalForm, parseNewGoalFields, sortGoals, summarizeGoals } from './goals'
import { isGoalContribution, isSavingsGoal } from './validate'

const trip: SavingsGoal = { id: 'g1', name: 'Du lịch Đà Lạt', target: 10_000_000, deadline: '2027-03-15' }
const fund: SavingsGoal = { id: 'g2', name: 'Quỹ dự phòng', target: 1_000_000 }

const cs: GoalContribution[] = [
  { id: 'c1', goalId: 'g1', amount: 3_000_000, date: '2026-10-01' },
  { id: 'c2', goalId: 'g1', amount: 1_000_000, date: '2026-11-01' },
  { id: 'c3', goalId: 'g1', amount: -500_000, date: '2026-11-20' },
  { id: 'c4', goalId: 'g2', amount: 1_000_000, date: '2026-11-05' },
]

const form = (entries: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe('goalProgress', () => {
  it('đã để dành = góp − rút; chia số còn thiếu cho các tháng còn lại (tính cả tháng này)', () => {
    expect(goalProgress(trip, cs, '2026-12-04')).toEqual({
      saved: 3_500_000,
      remaining: 6_500_000,
      percent: 35,
      isReached: false,
      isOverdue: false,
      daysLeft: 101,
      monthsLeft: 4, // 12, 1, 2, 3
      perMonth: 1_625_000,
    })
  })

  it('làm tròn lên nghìn đồng; đạt mục tiêu thì không còn hạn / số mỗi tháng', () => {
    const odd: SavingsGoal = { id: 'g3', name: 'X', target: 1_000_000, deadline: '2027-02-01' }
    expect(goalProgress(odd, [], '2026-12-04').perMonth).toBe(334_000)
    expect(goalProgress(fund, cs, '2026-12-04')).toMatchObject({ isReached: true, percent: 100, daysLeft: null, perMonth: null })
  })

  it('quá hạn mà chưa đạt', () => {
    expect(goalProgress(trip, cs, '2027-04-01')).toMatchObject({ isOverdue: true, monthsLeft: null, perMonth: null })
  })

  it('rút nhiều hơn góp không làm số đã để dành âm', () => {
    expect(goalProgress(fund, [{ id: 'x', goalId: 'g2', amount: -5, date: '2026-12-01' }], '2026-12-04').saved).toBe(0)
  })
})

describe('tổng hợp, sắp xếp, lịch sử', () => {
  it('tổng mục tiêu và đã để dành; chưa đạt lên trước; lịch sử mới nhất trước', () => {
    expect(summarizeGoals([trip, fund], cs)).toEqual({ target: 11_000_000, saved: 4_500_000 })
    expect(sortGoals([fund, trip], cs).map((g) => g.id)).toEqual(['g1', 'g2'])
    expect(contributionsOf('g1', cs).map((c) => c.id)).toEqual(['c3', 'c2', 'c1'])
  })
})

describe('parseGoalForm', () => {
  it('bỏ field tùy chọn rỗng; báo lỗi rõ ràng', () => {
    expect(parseGoalForm(form({ name: 'Laptop', target: '20000000', deadline: '', note: '' }))).toEqual({ name: 'Laptop', target: 20_000_000 })
    expect(parseGoalForm(form({ name: '', target: '1' }))).toBe('Nhập tên mục tiêu')
    expect(parseGoalForm(form({ name: 'A', target: '0' }))).toBe('Số tiền mục tiêu phải lớn hơn 0')
  })
})

describe('parseContributionForm', () => {
  it('góp là số dương, rút là số âm; không rút quá số đã để dành', () => {
    expect(parseContributionForm(form({ amount: '500000', date: '2026-12-04' }), 'g1', 0)).toEqual({ goalId: 'g1', amount: 500_000, date: '2026-12-04' })
    expect(parseContributionForm(form({ amount: '200000', date: '2026-12-04', mode: 'withdraw' }), 'g1', 300_000)).toEqual({
      goalId: 'g1',
      amount: -200_000,
      date: '2026-12-04',
    })
    expect(parseContributionForm(form({ amount: '400000', date: '2026-12-04', mode: 'withdraw' }), 'g1', 300_000)).toMatch(/Không thể rút quá/)
    expect(parseContributionForm(form({ amount: '', date: '2026-12-04' }), 'g1', 0)).toBe('Số tiền góp phải lớn hơn 0')
  })
})

describe('type guard', () => {
  it('chặn dữ liệu sai dạng từ DB', () => {
    expect(isSavingsGoal(trip)).toBe(true)
    expect(isSavingsGoal({ ...trip, target: 0 })).toBe(false)
    expect(isGoalContribution(cs[2])).toBe(true)
    expect(isGoalContribution({ ...cs[0], amount: 0 })).toBe(false)
  })
})

describe('parseNewGoalFields', () => {
  it('đọc các ô mục tiêu mới trong form định kỳ, lỗi giống form mục tiêu', () => {
    expect(parseNewGoalFields(form({ goalName: 'Cưới vợ', goalTarget: '100000000', goalDeadline: '2027-12-31' }))).toEqual({
      name: 'Cưới vợ',
      target: 100_000_000,
      deadline: '2027-12-31',
    })
    expect(parseNewGoalFields(form({ goalName: '', goalTarget: '1' }))).toBe('Nhập tên mục tiêu')
    expect(parseNewGoalFields(form({ goalName: 'A', goalTarget: '' }))).toBe('Số tiền mục tiêu phải lớn hơn 0')
  })
})
