import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'

export interface Summary {
  income: number
  expense: number
  /** Để dành vào mục tiêu tiết kiệm: tổng góp − tổng rút. Không phải chi tiêu, nhưng không còn để tiêu. */
  saved: number
  /** Thu − chi − để dành */
  balance: number
}

const EMPTY: Summary = { income: 0, expense: 0, saved: 0, balance: 0 }

// `tx.kind` là discriminant → trong từng nhánh TS biết chính xác tx là Income hay Expense.
export function summarize(transactions: readonly Transaction[], contributions: readonly GoalContribution[] = []): Summary {
  const flows = transactions.reduce<Summary>((acc, tx) => {
    switch (tx.kind) {
      case 'income':
        return { ...acc, income: acc.income + tx.amount, balance: acc.balance + tx.amount }
      case 'expense':
        return { ...acc, expense: acc.expense + tx.amount, balance: acc.balance - tx.amount }
      default: {
        // Exhaustiveness check: thêm kind mới vào union mà quên xử lý → lỗi compile ở đây.
        const unreachable: never = tx
        return unreachable
      }
    }
  }, EMPTY)
  // Góp làm giảm tiền còn để tiêu, rút thì cộng lại
  const saved = contributions.reduce((sum, c) => sum + c.amount, 0)
  return { ...flows, saved, balance: flows.balance - saved }
}
