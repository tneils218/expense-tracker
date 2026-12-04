// Mọi thao tác dữ liệu với Supabase. Component không gọi supabase trực tiếp.
// Lỗi được ném ra dạng Error có thông báo tiếng Việt.
import type { PostgrestError } from '@supabase/supabase-js'
import type { Budget } from '../types/budget'
import type { Debt, DebtInput } from '../types/debt'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import type { PlannedOccurrence, Recurring, RecurringInput } from '../types/recurring'
import type { RegularExpenseCategory, Transaction, TransactionInput } from '../types/transaction'
import { planOccurrences } from './recurring'
import {
  compact,
  contributionToInsert,
  goalToInsert,
  rowToContribution,
  rowToGoal,
  debtToInsert,
  occurrenceToContribution,
  occurrenceToInsert,
  recurringToInsert,
  rowToBudget,
  rowToDebt,
  rowToRecurring,
  rowToTransaction,
  transactionToInsert,
} from './rows'
import { supabase } from './supabase'

export interface UserData {
  transactions: Transaction[]
  debts: Debt[]
  recurring: Recurring[]
  budgets: Budget[]
  goals: SavingsGoal[]
  contributions: GoalContribution[]
}

/** Kết quả áp dụng một khoản định kỳ: khoản đã cập nhật lastPeriod + giao dịch / lần góp mới tạo */
export interface AppliedRecurring {
  rule: Recurring
  created: Transaction[]
  contributions: GoalContribution[]
}

function fail(action: string, error: PostgrestError): never {
  console.error(action, error)
  // PGRST205: bảng không có trong schema → migration chưa chạy (lỗi cấu hình, không phải lỗi mạng).
  if (error.code === 'PGRST205') {
    throw new Error(
      `${action} thất bại: database chưa có bảng. Chạy file supabase/migrations/20261204000000_init.sql trong Supabase → SQL Editor.`,
    )
  }
  // 42501: không có quyền — thiếu GRANT hoặc RLS chặn.
  if (error.code === '42501') throw new Error(`${action} thất bại: không có quyền truy cập dữ liệu.`)
  throw new Error(`${action} thất bại. Kiểm tra kết nối mạng rồi thử lại.`)
}

/** RLS tự giới hạn dữ liệu của người đang đăng nhập → không cần lọc user_id ở đây. */
export async function fetchUserData(): Promise<UserData> {
  const [txs, debts, recurring, budgets, goals, contributions] = await Promise.all([
    supabase.from('transactions').select('*').order('date', { ascending: false }),
    supabase.from('debts').select('*').order('created_at'),
    supabase.from('recurring').select('*').order('created_at'),
    supabase.from('budgets').select('*'),
    supabase.from('savings_goals').select('*').order('created_at'),
    supabase.from('goal_contributions').select('*').order('date', { ascending: false }),
  ])
  if (txs.error) fail('Tải giao dịch', txs.error)
  if (debts.error) fail('Tải khoản nợ', debts.error)
  if (recurring.error) fail('Tải khoản định kỳ', recurring.error)
  if (budgets.error) fail('Tải ngân sách', budgets.error)
  if (goals.error) fail('Tải mục tiêu tiết kiệm', goals.error)
  if (contributions.error) fail('Tải lịch sử tiết kiệm', contributions.error)
  return {
    transactions: compact(txs.data.map(rowToTransaction), 'giao dịch'),
    debts: compact(debts.data.map(rowToDebt), 'khoản nợ'),
    recurring: compact(recurring.data.map(rowToRecurring), 'khoản định kỳ'),
    budgets: compact(budgets.data.map(rowToBudget), 'ngân sách'),
    goals: compact(goals.data.map(rowToGoal), 'mục tiêu tiết kiệm'),
    contributions: compact(contributions.data.map(rowToContribution), 'lần góp'),
  }
}

export async function insertTransaction(input: TransactionInput): Promise<Transaction> {
  const { data, error } = await supabase.from('transactions').insert(transactionToInsert(input)).select().single()
  if (error) fail('Lưu giao dịch', error)
  const tx = rowToTransaction(data)
  if (!tx) throw new Error('Dữ liệu trả về không hợp lệ')
  return tx
}

/** Số tiền, ngày, ghi chú — phần sửa được của một giao dịch / lần góp (loại, danh mục, nguồn giữ nguyên) */
export interface EntryPatch {
  amount: number
  date: string
  note?: string
}

export async function updateTransaction(id: string, patch: EntryPatch): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update({ amount: patch.amount, date: patch.date, note: patch.note ?? null })
    .eq('id', id)
    .select()
    .single()
  if (error) fail('Sửa giao dịch', error)
  const tx = rowToTransaction(data)
  if (!tx) throw new Error('Dữ liệu trả về không hợp lệ')
  return tx
}

/** Xóa giao dịch, kể cả lần tự ghi của khoản định kỳ (= hoãn kỳ đó: lastPeriod đã qua nên app không ghi lại). */
export async function deleteTransaction(id: string): Promise<void> {
  // RLS chặn xóa không báo lỗi mà chỉ xóa 0 dòng → lấy lại dòng đã xóa để biết có xóa thật không.
  const { data, error } = await supabase.from('transactions').delete().eq('id', id).select('id')
  if (error) fail('Xóa giao dịch', error)
  if (data.length === 0) throw new Error('Không xóa được giao dịch: không tìm thấy hoặc không có quyền.')
}

/** Ghi lại lần tự ghi của một kỳ đã hoãn (bỏ hoãn) — cùng recurring_id + period như lần app tự ghi */
export async function insertOccurrence(rule: Recurring, occ: PlannedOccurrence): Promise<Transaction> {
  if (rule.kind === 'saving') throw new Error('Khoản tiết kiệm định kỳ không ghi lại theo cách này')
  const { data, error } = await supabase.from('transactions').insert(occurrenceToInsert(rule, occ)).select().single()
  if (error) fail('Ghi lại kỳ đã hoãn', error)
  const tx = rowToTransaction(data)
  if (!tx) throw new Error('Dữ liệu trả về không hợp lệ')
  return tx
}

export async function insertDebt(input: DebtInput): Promise<Debt> {
  const { data, error } = await supabase.from('debts').insert(debtToInsert(input)).select().single()
  if (error) fail('Lưu khoản nợ', error)
  const debt = rowToDebt(data)
  if (!debt) throw new Error('Dữ liệu trả về không hợp lệ')
  return debt
}

export async function updateDebt(id: string, input: DebtInput): Promise<Debt> {
  const { data, error } = await supabase.from('debts').update(debtToInsert(input)).eq('id', id).select().single()
  if (error) fail('Sửa khoản nợ', error)
  const debt = rowToDebt(data)
  if (!debt) throw new Error('Dữ liệu trả về không hợp lệ')
  return debt
}

export async function deleteDebt(id: string): Promise<void> {
  const { error } = await supabase.from('debts').delete().eq('id', id)
  if (error) fail('Xóa khoản nợ', error)
}

function toRecurring(data: Parameters<typeof rowToRecurring>[0]): Recurring {
  const rule = rowToRecurring(data)
  if (!rule) throw new Error('Dữ liệu trả về không hợp lệ')
  return rule
}

export async function insertRecurring(input: RecurringInput): Promise<Recurring> {
  const { data, error } = await supabase.from('recurring').insert(recurringToInsert(input)).select().single()
  if (error) fail('Lưu khoản định kỳ', error)
  return toRecurring(data)
}

export async function updateRecurring(id: string, patch: { active: boolean; lastPeriod: string | null }): Promise<Recurring> {
  const { data, error } = await supabase
    .from('recurring')
    .update({ active: patch.active, last_period: patch.lastPeriod })
    .eq('id', id)
    .select()
    .single()
  if (error) fail('Cập nhật khoản định kỳ', error)
  return toRecurring(data)
}

/** Sửa nội dung khoản định kỳ (tên, số tiền, ngày…); không đổi trạng thái chạy / lastPeriod. */
export async function editRecurring(id: string, input: RecurringInput): Promise<Recurring> {
  const { data, error } = await supabase.from('recurring').update(recurringToInsert(input)).eq('id', id).select().single()
  if (error) fail('Sửa khoản định kỳ', error)
  return toRecurring(data)
}

export async function deleteRecurring(id: string): Promise<void> {
  const { error } = await supabase.from('recurring').delete().eq('id', id)
  if (error) fail('Xóa khoản định kỳ', error)
}

/**
 * Tạo giao dịch cho các tháng đã đến hạn rồi ghi lại lastPeriod.
 * `remaining`: số còn được ghi (ruleRemaining) — còn nợ / còn thiếu của mục tiêu; null nếu là khoản thường.
 * Khoản nợ đã trả đủ / mục tiêu đã đạt → tự tạm dừng.
 * An toàn khi chạy lại / chạy song song: unique (recurring_id, period) + ignoreDuplicates
 * → tháng đã có giao dịch bị bỏ qua (và không có trong `created`).
 */
export async function applyRecurring(rule: Recurring, today: string, remaining: number | null): Promise<AppliedRecurring> {
  const plan = planOccurrences(rule, today, remaining)
  const active = plan.settled ? false : rule.active

  let created: Transaction[] = []
  let contributions: GoalContribution[] = []
  if (plan.occurrences.length > 0 && rule.kind === 'saving') {
    // Tiết kiệm: ghi lần góp vào mục tiêu, không tạo giao dịch thu / chi
    const inserted = await supabase
      .from('goal_contributions')
      .upsert(
        plan.occurrences.map((occ) => occurrenceToContribution(rule, occ)),
        { onConflict: 'recurring_id,period', ignoreDuplicates: true },
      )
      .select()
    if (inserted.error) fail('Tạo lần góp tiết kiệm định kỳ', inserted.error)
    contributions = compact(inserted.data.map(rowToContribution), 'lần góp')
  } else if (plan.occurrences.length > 0 && rule.kind !== 'saving') {
    const inserted = await supabase
      .from('transactions')
      .upsert(
        plan.occurrences.map((occ) => occurrenceToInsert(rule, occ)),
        { onConflict: 'recurring_id,period', ignoreDuplicates: true },
      )
      .select()
    if (inserted.error) fail('Tạo giao dịch định kỳ', inserted.error)
    created = compact(inserted.data.map(rowToTransaction), 'giao dịch')
  }

  if (plan.lastPeriod === rule.lastPeriod && active === rule.active) return { rule, created, contributions }
  const updated = await updateRecurring(rule.id, { active, lastPeriod: plan.lastPeriod })
  return { rule: updated, created, contributions }
}

/** Đặt / đổi hạn mức của một danh mục (mỗi danh mục một dòng → upsert theo user_id + category). */
export async function saveBudget(category: RegularExpenseCategory, amount: number): Promise<Budget> {
  const { data, error } = await supabase
    .from('budgets')
    .upsert({ category, amount }, { onConflict: 'user_id,category' })
    .select()
    .single()
  if (error) fail('Lưu ngân sách', error)
  const budget = rowToBudget(data)
  if (!budget) throw new Error('Dữ liệu trả về không hợp lệ')
  return budget
}

export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from('budgets').delete().eq('id', id)
  if (error) fail('Xóa ngân sách', error)
}

function toGoal(data: Parameters<typeof rowToGoal>[0]): SavingsGoal {
  const goal = rowToGoal(data)
  if (!goal) throw new Error('Dữ liệu trả về không hợp lệ')
  return goal
}

export async function insertGoal(input: SavingsGoalInput): Promise<SavingsGoal> {
  const { data, error } = await supabase.from('savings_goals').insert(goalToInsert(input)).select().single()
  if (error) fail('Lưu mục tiêu', error)
  return toGoal(data)
}

export async function updateGoal(id: string, input: SavingsGoalInput): Promise<SavingsGoal> {
  const { data, error } = await supabase.from('savings_goals').update(goalToInsert(input)).eq('id', id).select().single()
  if (error) fail('Sửa mục tiêu', error)
  return toGoal(data)
}

/** Xóa mục tiêu; DB xóa luôn lịch sử góp (on delete cascade). */
export async function deleteGoal(id: string): Promise<void> {
  const { error } = await supabase.from('savings_goals').delete().eq('id', id)
  if (error) fail('Xóa mục tiêu', error)
}

/** Sửa lần góp / rút: `patch.amount` có dấu (góp > 0, rút < 0) */
export async function updateContribution(id: string, patch: EntryPatch): Promise<GoalContribution> {
  const { data, error } = await supabase
    .from('goal_contributions')
    .update({ amount: patch.amount, date: patch.date, note: patch.note ?? null })
    .eq('id', id)
    .select()
    .single()
  if (error) fail('Sửa lần góp', error)
  const contribution = rowToContribution(data)
  if (!contribution) throw new Error('Dữ liệu trả về không hợp lệ')
  return contribution
}

/** Xóa lần góp / rút, kể cả lần tự góp của khoản định kỳ (lastPeriod đã qua nên app không góp lại). */
export async function deleteContribution(id: string): Promise<void> {
  const { data, error } = await supabase.from('goal_contributions').delete().eq('id', id).select('id')
  if (error) fail('Xóa lần góp', error)
  if (data.length === 0) throw new Error('Không xóa được lần góp: không tìm thấy hoặc không có quyền.')
}

export async function insertContribution(input: GoalContributionInput): Promise<GoalContribution> {
  const { data, error } = await supabase.from('goal_contributions').insert(contributionToInsert(input)).select().single()
  if (error) fail(input.amount > 0 ? 'Lưu lần góp' : 'Lưu lần rút', error)
  const contribution = rowToContribution(data)
  if (!contribution) throw new Error('Dữ liệu trả về không hợp lệ')
  return contribution
}

