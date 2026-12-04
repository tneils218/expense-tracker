import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'

/** Một dòng trong danh sách giao dịch: giao dịch thu / chi, hoặc lần góp / rút tiết kiệm */
export type LedgerItem = { type: 'tx'; tx: Transaction } | { type: 'saving'; contribution: GoalContribution }

export interface DayGroup {
  date: string
  items: LedgerItem[]
  /** Thu − chi − để dành trong ngày (khớp cách tính số dư) */
  net: number
}

export function ledgerItemId(item: LedgerItem): string {
  return item.type === 'tx' ? item.tx.id : item.contribution.id
}

/** Nhóm theo ngày, ngày mới nhất trước; trong ngày: giao dịch trước, lần góp / rút sau, giữ thứ tự đầu vào. */
export function groupByDay(transactions: readonly Transaction[], contributions: readonly GoalContribution[] = []): DayGroup[] {
  const groups = new Map<string, DayGroup>()
  const add = (date: string, item: LedgerItem, delta: number) => {
    let g = groups.get(date)
    if (!g) {
      g = { date, items: [], net: 0 }
      groups.set(date, g)
    }
    g.items.push(item)
    g.net += delta
  }
  for (const tx of transactions) add(tx.date, { type: 'tx', tx }, tx.kind === 'income' ? tx.amount : -tx.amount)
  for (const c of contributions) add(c.date, { type: 'saving', contribution: c }, -c.amount)
  return [...groups.values()].toSorted((a, b) => b.date.localeCompare(a.date))
}
