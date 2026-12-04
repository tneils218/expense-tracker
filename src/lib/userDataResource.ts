// Promise dữ liệu theo từng người dùng, để `use()` đọc trong Suspense.
// Phải cache: nếu mỗi lần render tạo promise mới, Suspense sẽ treo mãi.
import { applyRecurring, fetchUserData, type UserData } from './api'
import { todayISO } from './format'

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
  const results = await Promise.all(
    data.recurring.map((rule) =>
      applyRecurring(rule, today).catch((e: unknown) => {
        console.error('Không tạo được giao dịch định kỳ', rule.name, e)
        failed.push(rule.name)
        if (!reason && e instanceof Error) reason = e.message
        return { rule, created: [] }
      }),
    ),
  )
  const created = results.flatMap((r) => r.created)
  return {
    ...data,
    // Trước đây chỉ ghi console → người dùng thấy số dư 0 mà không biết vì sao
    syncError: failed.length === 0 ? null : `Chưa tạo được giao dịch cho khoản định kỳ: ${failed.join(', ')}. ${reason}`.trim(),
    recurring: results.map((r) => r.rule),
    // Giữ thứ tự mới nhất trước như khi tải từ server
    transactions: [...created, ...data.transactions].sort((a, b) => b.date.localeCompare(a.date)),
  }
}
