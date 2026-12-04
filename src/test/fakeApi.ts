// Bản giả của src/lib/api.ts cho test (vi.mock) — mỗi người dùng một "bảng" trong bộ nhớ,
// giống RLS: chỉ thấy dữ liệu của người đang đăng nhập.
import type { AppliedRecurring, EntryPatch, UserData } from '../lib/api'
import { isDebtLinked } from '../lib/debt'
import { isRecurringDebt, planOccurrences } from '../lib/recurring'
import { getAuthState } from '../lib/authStore'
import type { Budget } from '../types/budget'
import type { Debt, DebtInput } from '../types/debt'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from '../types/goal'
import type { PlannedOccurrence, Recurring, RecurringInput } from '../types/recurring'
import type { RegularExpenseCategory, Transaction, TransactionInput } from '../types/transaction'

const db = new Map<string, UserData>()
// Chờ một nhịp như gọi mạng thật. Promise resolve ngay (microtask) có thể xong khi act() của
// user-event còn chạy → React xếp việc render lại vào hàng đợi của act và không bao giờ chạy.
const network = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
/** Đặt true để lần gọi fetchUserData kế tiếp ném lỗi (giả lập mất mạng) */
export const fakeFailures = { nextFetch: false, applyRecurring: false }

function mine(): UserData {
  const auth = getAuthState()
  if (auth.status !== 'signedIn') throw new Error('Chưa đăng nhập')
  let data = db.get(auth.user.id)
  if (!data) {
    data = { transactions: [], debts: [], recurring: [], budgets: [], goals: [], contributions: [] }
    db.set(auth.user.id, data)
  }
  return data
}

export async function fetchUserData(): Promise<UserData> {
  await network()
  if (fakeFailures.nextFetch) {
    fakeFailures.nextFetch = false
    throw new Error('Tải giao dịch thất bại. Kiểm tra kết nối mạng rồi thử lại.')
  }
  const data = mine()
  return {
    transactions: [...data.transactions],
    debts: [...data.debts],
    recurring: [...data.recurring],
    budgets: [...data.budgets],
    goals: [...data.goals],
    contributions: [...data.contributions],
  }
}

export async function insertTransaction(input: TransactionInput): Promise<Transaction> {
  await network()
  const tx = { ...input, id: crypto.randomUUID() }
  mine().transactions.unshift(tx)
  return tx
}

export async function updateTransaction(id: string, patch: EntryPatch): Promise<Transaction> {
  await network()
  const data = mine()
  const old = data.transactions.find((t) => t.id === id)
  if (!old) throw new Error('Sửa giao dịch thất bại: không tìm thấy giao dịch.')
  const { note: _oldNote, ...rest } = old
  const tx: Transaction = { ...rest, amount: patch.amount, date: patch.date, ...(patch.note ? { note: patch.note } : {}) }
  data.transactions = data.transactions.map((t) => (t.id === id ? tx : t))
  return tx
}

export async function deleteTransaction(id: string): Promise<void> {
  await network()
  const data = mine()
  if (!data.transactions.some((t) => t.id === id)) throw new Error('Không xóa được giao dịch: không tìm thấy hoặc không có quyền.')
  data.transactions = data.transactions.filter((t) => t.id !== id)
}

export async function insertOccurrence(rule: Recurring, occ: PlannedOccurrence): Promise<Transaction> {
  await network()
  if (rule.kind === 'saving') throw new Error('Khoản tiết kiệm định kỳ không ghi lại theo cách này')
  const base = { amount: occ.amount, date: occ.date, note: rule.name, recurringId: rule.id, id: crypto.randomUUID() }
  const tx: Transaction =
    rule.kind === 'income'
      ? rule.source === 'debt'
        ? { ...base, kind: 'income', source: 'debt', debtId: rule.debtId }
        : { ...base, kind: 'income', source: rule.source }
      : rule.category === 'debt'
        ? { ...base, kind: 'expense', category: 'debt', debtId: rule.debtId }
        : { ...base, kind: 'expense', category: rule.category }
  mine().transactions.unshift(tx)
  return tx
}

export async function insertDebt(input: DebtInput): Promise<Debt> {
  await network()
  const debt = { ...input, id: crypto.randomUUID() }
  mine().debts.push(debt)
  return debt
}

export async function updateDebt(id: string, input: DebtInput): Promise<Debt> {
  await network()
  const data = mine()
  const debt = { ...input, id }
  data.debts = data.debts.map((d) => (d.id === id ? debt : d))
  return debt
}

export async function deleteDebt(id: string): Promise<void> {
  await network()
  const data = mine()
  data.debts = data.debts.filter((d) => d.id !== id)
  // on delete cascade
  data.transactions = data.transactions.filter((t) => !(isDebtLinked(t) && t.debtId === id))
  data.recurring = data.recurring.filter((r) => !(isRecurringDebt(r) && r.debtId === id))
}

export async function insertRecurring(input: RecurringInput): Promise<Recurring> {
  await network()
  const rule: Recurring = { ...input, id: crypto.randomUUID(), lastPeriod: null, active: true }
  mine().recurring.push(rule)
  return rule
}

export async function updateRecurring(id: string, patch: { active: boolean; lastPeriod: string | null }): Promise<Recurring> {
  await network()
  const data = mine()
  const rule = data.recurring.find((r) => r.id === id)
  if (!rule) throw new Error('Không tìm thấy khoản định kỳ')
  const updated = { ...rule, ...patch }
  data.recurring = data.recurring.map((r) => (r.id === id ? updated : r))
  return updated
}

export async function editRecurring(id: string, input: RecurringInput): Promise<Recurring> {
  await network()
  const data = mine()
  const old = data.recurring.find((r) => r.id === id)
  if (!old) throw new Error('Không tìm thấy khoản định kỳ')
  const rule: Recurring = { ...input, id, active: old.active, lastPeriod: old.lastPeriod }
  data.recurring = data.recurring.map((r) => (r.id === id ? rule : r))
  return rule
}

export async function deleteRecurring(id: string): Promise<void> {
  await network()
  const data = mine()
  data.recurring = data.recurring.filter((r) => r.id !== id)
  // on delete cascade
  data.transactions = data.transactions.filter((t) => t.recurringId !== id)
  data.contributions = data.contributions.filter((c) => c.recurringId !== id)
}

export async function applyRecurring(rule: Recurring, today: string, remaining: number | null): Promise<AppliedRecurring> {
  const plan = planOccurrences(rule, today, remaining)
  const active = plan.settled ? false : rule.active
  if (plan.occurrences.length === 0 && plan.lastPeriod === rule.lastPeriod && active === rule.active) {
    return { rule, created: [], contributions: [] }
  }
  await network()
  if (fakeFailures.applyRecurring) throw new Error('Tạo giao dịch định kỳ thất bại: không có quyền truy cập dữ liệu.')
  const data = mine()
  let created: Transaction[] = []
  let contributions: GoalContribution[] = []
  if (rule.kind === 'saving') {
    contributions = plan.occurrences.map((occ) => ({
      id: crypto.randomUUID(),
      goalId: rule.goalId,
      amount: occ.amount,
      date: occ.date,
      note: rule.name,
      recurringId: rule.id,
    }))
    data.contributions.unshift(...contributions)
  } else {
    created = plan.occurrences.map((occ): Transaction => {
      const base = { id: crypto.randomUUID(), amount: occ.amount, date: occ.date, note: rule.name, recurringId: rule.id }
      if (rule.kind === 'income') {
        return rule.source === 'debt' ? { ...base, kind: 'income', source: 'debt', debtId: rule.debtId } : { ...base, kind: 'income', source: rule.source }
      }
      return rule.category === 'debt'
        ? { ...base, kind: 'expense', category: 'debt', debtId: rule.debtId }
        : { ...base, kind: 'expense', category: rule.category }
    })
    data.transactions.unshift(...created)
  }
  return { rule: await updateRecurring(rule.id, { active, lastPeriod: plan.lastPeriod }), created, contributions }
}

export async function saveBudget(category: RegularExpenseCategory, amount: number): Promise<Budget> {
  await network()
  const data = mine()
  const old = data.budgets.find((b) => b.category === category)
  const budget = { id: old?.id ?? crypto.randomUUID(), category, amount }
  data.budgets = [...data.budgets.filter((b) => b.category !== category), budget]
  return budget
}

export async function deleteBudget(id: string): Promise<void> {
  await network()
  const data = mine()
  data.budgets = data.budgets.filter((b) => b.id !== id)
}

export async function insertGoal(input: SavingsGoalInput): Promise<SavingsGoal> {
  await network()
  const goal = { ...input, id: crypto.randomUUID() }
  mine().goals.push(goal)
  return goal
}

export async function updateGoal(id: string, input: SavingsGoalInput): Promise<SavingsGoal> {
  await network()
  const data = mine()
  const goal = { ...input, id }
  data.goals = data.goals.map((g) => (g.id === id ? goal : g))
  return goal
}

export async function deleteGoal(id: string): Promise<void> {
  await network()
  const data = mine()
  data.goals = data.goals.filter((g) => g.id !== id)
  // on delete cascade
  data.contributions = data.contributions.filter((c) => c.goalId !== id)
  data.recurring = data.recurring.filter((r) => !(r.kind === 'saving' && r.goalId === id))
}

export async function insertContribution(input: GoalContributionInput): Promise<GoalContribution> {
  await network()
  const contribution = { ...input, id: crypto.randomUUID() }
  mine().contributions.unshift(contribution)
  return contribution
}

export async function updateContribution(id: string, patch: EntryPatch): Promise<GoalContribution> {
  await network()
  const data = mine()
  const old = data.contributions.find((c) => c.id === id)
  if (!old) throw new Error('Sửa lần góp thất bại: không tìm thấy lần góp.')
  const { note: _oldNote, ...rest } = old
  const contribution: GoalContribution = { ...rest, amount: patch.amount, date: patch.date, ...(patch.note ? { note: patch.note } : {}) }
  data.contributions = data.contributions.map((c) => (c.id === id ? contribution : c))
  return contribution
}

export async function deleteContribution(id: string): Promise<void> {
  await network()
  const data = mine()
  if (!data.contributions.some((c) => c.id === id)) throw new Error('Không xóa được lần góp: không tìm thấy hoặc không có quyền.')
  data.contributions = data.contributions.filter((c) => c.id !== id)
}

export function resetFakeApi(): void {
  db.clear()
  fakeFailures.nextFetch = false
  fakeFailures.applyRecurring = false
}
