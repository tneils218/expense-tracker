// Promise dữ liệu theo từng người dùng, để `use()` đọc trong Suspense.
// Phải cache: nếu mỗi lần render tạo promise mới, Suspense sẽ treo mãi.
import { applyRecurring, fetchUserData, type UserData } from './api'
import { todayISO } from './format'
import { ruleRemaining } from './recurring'
import type { Recurring } from '../types/recurring'
import type { GoalContribution } from '../types/goal'
import type { Transaction } from '../types/transaction'

/** Dữ liệu đã tải + lỗi khi tạo giao dịch định kỳ (nếu có) để App báo cho người dùng */
export interface LoadedData extends UserData {
  syncError: string | null
}

const cache = new Map<string, Promise<LoadedData>>()

export function loadUserData(userId: string): Promise<LoadedData> {
  let promise = cache.get(userId)
  if (!promise) {
    promise = fetchUserData().then((data) => syncRecurring(data, todayISO()))
    cache.set(userId, promise)
  }
  return promise
}

/** Bỏ cache (đăng xuất, thử lại sau lỗi) → lần đọc sau tải mới từ server. */
export function invalidateUserData(userId: string): void {
  cache.delete(userId)
}

/**
 * Mỗi lần tải dữ liệu: tạo các giao dịch định kỳ đã đến hạn mà chưa tạo.
 * Một khoản lỗi không chặn cả app — bỏ qua, lần mở sau sẽ thử lại (không sinh trùng nhờ ràng buộc unique).
 */
export async function syncRecurring(data: UserData, today: string): Promise<LoadedData> {
  const failed: string[] = []
  let reason = ''
  const rules: Recurring[] = []
  const created: Transaction[] = []
  const contributed: GoalContribution[] = []
  // Tuần tự (không Promise.all): khoản trả nợ / tiết kiệm tính số còn lại từ cả các lần vừa tạo ở vòng trước,
  // nên hai khoản định kỳ cùng trỏ một khoản nợ / mục tiêu cũng không ghi vượt.
  for (const rule of data.recurring) {
    const remaining = ruleRemaining(
      rule,
      { debts: data.debts, transactions: [...created, ...data.transactions], goals: data.goals, contributions: [...contributed, ...data.contributions] },
      today,
    )
    try {
      const result = await applyRecurring(rule, today, remaining)
      rules.push(result.rule)
      created.push(...result.created)
      contributed.push(...result.contributions)
    } catch (e) {
      console.error('Không tạo được giao dịch định kỳ', rule.name, e)
      failed.push(rule.name)
      if (!reason && e instanceof Error) reason = e.message
      rules.push(rule)
    }
  }
  return {
    ...data,
    // Trước đây chỉ ghi console → người dùng thấy số dư 0 mà không biết vì sao
    syncError: failed.length === 0 ? null : `Chưa tạo được giao dịch cho khoản định kỳ: ${failed.join(', ')}. ${reason}`.trim(),
    recurring: rules,
    // Giữ thứ tự mới nhất trước như khi tải từ server
    transactions: [...created, ...data.transactions].sort((a, b) => b.date.localeCompare(a.date)),
    contributions: [...contributed, ...data.contributions],
  }
}
