import type { Transaction } from '../types/transaction'

export interface DayGroup {
  date: string
  items: Transaction[]
  /** Thu − chi trong ngày */
  net: number
}

/** Nhóm giao dịch theo ngày, ngày mới nhất trước; trong ngày giữ thứ tự đầu vào. */
export function groupByDay(transactions: readonly Transaction[]): DayGroup[] {
  const groups = new Map<string, DayGroup>()
  for (const tx of transactions) {
    let g = groups.get(tx.date)
    if (!g) {
      g = { date: tx.date, items: [], net: 0 }
      groups.set(tx.date, g)
    }
    g.items.push(tx)
    g.net += tx.kind === 'income' ? tx.amount : -tx.amount
  }
  return [...groups.values()].toSorted((a, b) => b.date.localeCompare(a.date))
}
