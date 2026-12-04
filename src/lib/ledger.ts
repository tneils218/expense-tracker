import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'

/** Một dòng trong danh sách giao dịch: giao dịch thu / chi, hoặc lần góp / rút tiết kiệm */
export type LedgerItem = { type: 'tx'; tx: Transaction } | { type: 'saving'; contribution: GoalContribution }

export interface DayGroup {
  date: string
  items: LedgerItem[]
}

export function ledgerItemId(item: LedgerItem): string {
  return item.type === 'tx' ? item.tx.id : item.contribution.id
}

/** Nhóm theo ngày, ngày mới nhất trước; trong ngày: giao dịch trước, lần góp / rút sau, giữ thứ tự đầu vào. */
export function groupByDay(transactions: readonly Transaction[], contributions: readonly GoalContribution[] = []): DayGroup[] {
  const groups = new Map<string, DayGroup>()
  const add = (date: string, item: LedgerItem) => {
    let g = groups.get(date)
    if (!g) {
      g = { date, items: [] }
      groups.set(date, g)
    }
    g.items.push(item)
  }
  for (const tx of transactions) add(tx.date, { type: 'tx', tx })
  for (const c of contributions) add(c.date, { type: 'saving', contribution: c })
  return [...groups.values()].toSorted((a, b) => b.date.localeCompare(a.date))
}

/**
 * `limit` dòng mới nhất (giao dịch + lần góp / rút), theo đúng thứ tự `groupByDay` hiển thị:
 * ngày mới trước; trong ngày giao dịch trước, lần góp / rút sau.
 */
export function recentEntries(
  transactions: readonly Transaction[],
  contributions: readonly GoalContribution[],
  limit: number,
): { transactions: Transaction[]; contributions: GoalContribution[] } {
  const items = groupByDay(transactions, contributions)
    .flatMap((g) => g.items)
    .slice(0, limit)
  return {
    transactions: items.flatMap((i) => (i.type === 'tx' ? [i.tx] : [])),
    contributions: items.flatMap((i) => (i.type === 'saving' ? [i.contribution] : [])),
  }
}
