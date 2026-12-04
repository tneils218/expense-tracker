// Mục tiêu tiết kiệm. Tiền để dành không phải chi tiêu → không đi qua bảng giao dịch;
// số đã góp tính từ các GoalContribution (góp > 0, rút < 0).
export interface SavingsGoal {
  id: string
  name: string
  target: number // VND, > 0
  deadline?: string // ISO yyyy-mm-dd
  note?: string
}

export type SavingsGoalInput = Omit<SavingsGoal, 'id'>

export interface GoalContribution {
  id: string
  goalId: string
  /** > 0 góp vào, < 0 rút ra */
  amount: number
  date: string // ISO yyyy-mm-dd
  note?: string
  /** Có = lần góp tự động từ khoản định kỳ tiết kiệm (không xóa lẻ được) */
  recurringId?: string
  /** Có = dòng điều chỉnh của lần góp / rút này (số là phần chênh lệch) */
  adjustsId?: string
}

export type GoalContributionInput = Omit<GoalContribution, 'id'>
