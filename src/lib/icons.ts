import {
  Bus,
  Ellipsis,
  Gift,
  HandCoins,
  HeartPulse,
  House,
  PiggyBank,
  ShoppingBag,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Recurring } from '../types/recurring'
import type { ExpenseCategory, IncomeSource, Transaction } from '../types/transaction'

// Record<Union, …> → thêm danh mục mới mà quên icon là lỗi compile (giống labels.ts).
export const CATEGORY_ICONS: Record<ExpenseCategory, LucideIcon> = {
  food: Utensils,
  transport: Bus,
  housing: House,
  shopping: ShoppingBag,
  health: HeartPulse,
  debt: HandCoins,
  other: Ellipsis,
}

export const SOURCE_ICONS: Record<IncomeSource, LucideIcon> = {
  salary: Wallet,
  bonus: Gift,
  investment: TrendingUp,
  debt: HandCoins,
  other: Ellipsis,
}

export function transactionIcon(tx: Transaction): LucideIcon {
  return tx.kind === 'income' ? SOURCE_ICONS[tx.source] : CATEGORY_ICONS[tx.category]
}

export function recurringIcon(rule: Recurring): LucideIcon {
  if (rule.kind === 'saving') return PiggyBank
  return rule.kind === 'income' ? SOURCE_ICONS[rule.source] : CATEGORY_ICONS[rule.category]
}
