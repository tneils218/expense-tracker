import type { Transaction } from '../types/transaction'

export interface Summary {
  income: number
  expense: number
  balance: number
}

const EMPTY: Summary = { income: 0, expense: 0, balance: 0 }

// BÀI TẬP 1: tính tổng thu, tổng chi, số dư.
// `tx.kind` là discriminant → trong từng nhánh TS biết chính xác tx là Income hay Expense.
export function summarize(transactions: readonly Transaction[]): Summary {
  return transactions.reduce<Summary>((acc, tx) => {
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
}
