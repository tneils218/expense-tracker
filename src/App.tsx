import { startTransition, Suspense, use, useState } from 'react'
import { AppLayout } from './components/AppLayout'
import { ErrorBoundary } from './components/ErrorBoundary'
import { useAuth } from './hooks/useAuth'
import { useRoute } from './hooks/useRoute'
import {
  applyRecurring,
  deleteBudget,
  deleteGoal,
  deleteDebt,
  deleteContribution,
  deleteRecurring,
  deleteTransaction,
  insertContribution,
  insertDebt,
  insertGoal,
  insertRecurring,
  insertOccurrence,
  insertTransaction,
  editRecurring,
  saveBudget,
  updateDebt,
  updateGoal,
  updateContribution,
  updateRecurring,
  updateTransaction,
  type EntryPatch,
} from './lib/api'
import { debtProgress, isDebtLinked } from './lib/debt'
import { todayISO } from './lib/format'
import { DEBT_COPY } from './lib/labels'
import { isRecurringDebt, recordedSkip, resumedLastPeriod, ruleRemaining, skippedLastPeriod, unskippedLastPeriod } from './lib/recurring'
import { colorTransition, focusRing } from './lib/styles'
import { invalidateUserData, loadUserData } from './lib/userDataResource'
import { DashboardPage } from './pages/DashboardPage'
import { DebtsPage } from './pages/DebtsPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { HistoryPage } from './pages/HistoryPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { BudgetsPage } from './pages/BudgetsPage'
import { RecurringPage } from './pages/RecurringPage'
import { SavingsPage } from './pages/SavingsPage'
import type { User } from './types/auth'
import type { Debt, DebtInput } from './types/debt'
import type { GoalContribution, GoalContributionInput, SavingsGoal, SavingsGoalInput } from './types/goal'
import type { NewTarget, Recurring, RecurringInput, SkipAction } from './types/recurring'
import type { RegularExpenseCategory, Transaction, TransactionInput } from './types/transaction'

export default function App() {
  const auth = useAuth()
  const { state } = auth

  if (state.status === 'loading') {
    return <p className="flex min-h-dvh items-center justify-center text-gray-500">Đang tải…</p>
  }
  // Chưa đăng nhập: mọi đường dẫn đều hiện trang đăng nhập, URL giữ nguyên
  // → đăng nhập xong người dùng ở đúng trang họ định vào.
  if (state.status === 'signedOut') return <LoginPage auth={auth} />

  const { user } = state
  const logout = async () => {
    await auth.logout()
    invalidateUserData(user.id)
  }
  // key = user.id: đổi tài khoản thì mount lại toàn bộ, state của người trước không sót lại.
  return <AuthedApp key={user.id} user={user} onLogout={logout} />
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại.')

/** Mục tiêu / khoản nợ vừa tạo từ form định kỳ, chưa có trong state */
interface NewlyCreated {
  goals: readonly SavingsGoal[]
  debts: readonly Debt[]
}
const NOTHING_CREATED: NewlyCreated = { goals: [], debts: [] }

function newTargetLabel(target: NewTarget): string {
  return target.kind === 'goal'
    ? `mục tiêu "${target.input.name}"`
    : `${DEBT_COPY[target.input.direction].noun} "${target.input.creditor}"`
}

function AuthedApp({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const route = useRoute()
  return (
    <AppLayout user={user} current={route} onLogout={onLogout}>
      <ErrorBoundary
        onReset={() => invalidateUserData(user.id)}
        fallback={(error, retry) => (
          <div role="alert" className="space-y-3 rounded-xl border border-gray-200 bg-surface p-4">
            <p className="font-medium">Không tải được dữ liệu.</p>
            <p className="text-sm text-gray-600">{error.message}</p>
            <button
              type="button"
              onClick={retry}
              className={`rounded bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover ${colorTransition} ${focusRing}`}
            >
              Thử lại
            </button>
          </div>
        )}
      >
        <Suspense fallback={<p className="py-10 text-center text-gray-500">Đang tải dữ liệu…</p>}>
          <UserDataApp userId={user.id} route={route} />
        </Suspense>
      </ErrorBoundary>
    </AppLayout>
  )
}

function UserDataApp({ userId, route }: { userId: string; route: ReturnType<typeof useRoute> }) {
  // use() đọc promise đã cache; lần đầu thì "treo" cho Suspense hiện chữ Đang tải.
  const initial = use(loadUserData(userId))
  const [transactions, setTransactions] = useState(initial.transactions)
  const [debts, setDebts] = useState(initial.debts)
  const [recurring, setRecurring] = useState(initial.recurring)
  const [budgets, setBudgets] = useState(initial.budgets)
  const [goals, setGoals] = useState(initial.goals)
  const [contributions, setContributions] = useState(initial.contributions)
  const [error, setError] = useState<string | null>(initial.syncError)

  const debtNames = new Map(debts.map((d) => [d.id, d.creditor]))
  const goalNames = new Map(goals.map((g) => [g.id, g.name]))

  // Mẫu chung: gọi server → thành công mới cập nhật state.
  // Cập nhật sau `await` phải bọc startTransition để vẫn thuộc transition của form action.
  const handleAdd = async (input: TransactionInput) => {
    try {
      const tx = await insertTransaction(input)
      startTransition(() => setTransactions((prev) => [tx, ...prev]))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  /** Sửa trực tiếp số tiền / ngày / ghi chú của giao dịch */
  const handleUpdateTransaction = async (id: string, patch: EntryPatch) => {
    try {
      const tx = await updateTransaction(id, patch)
      startTransition(() => setTransactions((prev) => prev.map((t) => (t.id === id ? tx : t))))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  /**
   * Xóa giao dịch. Lần tự ghi của khoản định kỳ: xóa = hoãn kỳ đó (app không ghi lại); nếu là lần trả cuối của khoản
   * nợ (đã đủ nên khoản định kỳ đã tự dừng) thì cho khoản định kỳ chạy lại để tháng sau tự trả.
   */
  const handleDeleteTransaction = async (id: string) => {
    try {
      const tx = transactions.find((t) => t.id === id)
      const rule = tx?.recurringId === undefined ? undefined : recurring.find((r) => r.id === tx.recurringId)
      await deleteTransaction(id)
      const reopened = rule ? await reopenIfSettled(rule) : undefined
      startTransition(() => {
        setTransactions((prev) => prev.filter((t) => t.id !== id))
        if (reopened) replaceRule(reopened)
      })
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleUpdateDebt = async (id: string, input: DebtInput) => {
    try {
      const debt = await updateDebt(id, input)
      startTransition(() => setDebts((prev) => prev.map((d) => (d.id === id ? debt : d))))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleSaveBudget = async (category: RegularExpenseCategory, amount: number) => {
    try {
      const budget = await saveBudget(category, amount)
      startTransition(() => setBudgets((prev) => [...prev.filter((b) => b.category !== category), budget]))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleAddGoal = async (input: SavingsGoalInput) => {
    try {
      const goal = await insertGoal(input)
      startTransition(() => setGoals((prev) => [...prev, goal]))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleEditGoal = async (id: string, input: SavingsGoalInput) => {
    try {
      const goal = await updateGoal(id, input)
      startTransition(() => setGoals((prev) => prev.map((g) => (g.id === id ? goal : g))))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleDeleteGoal = async (id: string) => {
    try {
      await deleteGoal(id)
      startTransition(() => {
        setGoals((prev) => prev.filter((g) => g.id !== id))
        // DB xóa luôn lịch sử góp (on delete cascade) → làm y như vậy ở state.
        setContributions((prev) => prev.filter((c) => c.goalId !== id))
        // Khoản định kỳ tiết kiệm của mục tiêu này cũng bị xóa (recurring.goal_id on delete cascade)
        setRecurring((prev) => prev.filter((r) => !(r.kind === 'saving' && r.goalId === id)))
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const handleContribute = async (input: GoalContributionInput) => {
    try {
      const contribution = await insertContribution(input)
      startTransition(() => setContributions((prev) => [contribution, ...prev]))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  /** Sửa trực tiếp lần góp / rút (`patch.amount` có dấu) */
  const handleUpdateContribution = async (id: string, patch: EntryPatch) => {
    try {
      const contribution = await updateContribution(id, patch)
      startTransition(() => setContributions((prev) => prev.map((c) => (c.id === id ? contribution : c))))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  /** Xóa lần góp / rút (kể cả lần tự góp: app không góp lại kỳ đó) */
  const handleDeleteContribution = async (id: string) => {
    try {
      await deleteContribution(id)
      startTransition(() => setContributions((prev) => prev.filter((c) => c.id !== id)))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleRemoveBudget = async (id: string) => {
    try {
      await deleteBudget(id)
      startTransition(() => setBudgets((prev) => prev.filter((b) => b.id !== id)))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleAddDebt = async (input: DebtInput) => {
    try {
      const debt = await insertDebt(input)
      startTransition(() => setDebts((prev) => [...prev, debt]))
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleDeleteDebt = async (id: string) => {
    try {
      await deleteDebt(id)
      startTransition(() => {
        setDebts((prev) => prev.filter((d) => d.id !== id))
        // DB xóa luôn các lần trả / thu của khoản này (on delete cascade) → làm y như vậy ở state.
        setTransactions((prev) => prev.filter((tx) => !(isDebtLinked(tx) && tx.debtId === id)))
        // Khoản định kỳ trả / thu nợ của khoản này cũng bị xóa (recurring.debt_id on delete cascade)
        setRecurring((prev) => prev.filter((r) => !(isRecurringDebt(r) && r.debtId === id)))
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  /** Thêm giao dịch vừa tạo từ khoản định kỳ, giữ thứ tự mới nhất trước */
  const addCreated = ({ created, contributions: added }: { created: readonly Transaction[]; contributions: readonly GoalContribution[] }) => {
    if (created.length > 0) setTransactions((prev) => [...created, ...prev].sort((a, b) => b.date.localeCompare(a.date)))
    if (added.length > 0) setContributions((prev) => [...added, ...prev])
  }
  /** Số còn phải trả / thu nếu là khoản trả nợ định kỳ (để không trả vượt), null nếu là khoản thường */
  // `extra`: mục tiêu / khoản nợ vừa tạo trong cùng thao tác (state chưa kịp cập nhật)
  const remainingOf = (rule: Recurring, extra: NewlyCreated = NOTHING_CREATED) =>
    ruleRemaining(
      rule,
      { debts: [...debts, ...extra.debts], transactions, goals: [...goals, ...extra.goals], contributions },
      todayISO(),
    )

  /**
   * Form định kỳ chọn "+ Tạo … mới": tạo mục tiêu (trang Tiết kiệm) / khoản nợ (trang Nợ) trước,
   * rồi trỏ khoản định kỳ tới nó.
   */
  const withNewTarget = async (input: RecurringInput, target?: NewTarget): Promise<{ input: RecurringInput; extra: NewlyCreated }> => {
    if (target?.kind === 'goal' && input.kind === 'saving') {
      const goal = await insertGoal(target.input)
      startTransition(() => setGoals((prev) => [...prev, goal]))
      return { input: { ...input, goalId: goal.id }, extra: { goals: [goal], debts: [] } }
    }
    if (target?.kind === 'debt' && isRecurringDebt(input)) {
      const debt = await insertDebt(target.input)
      startTransition(() => setDebts((prev) => [...prev, debt]))
      return { input: { ...input, debtId: debt.id }, extra: { goals: [], debts: [debt] } }
    }
    return { input, extra: NOTHING_CREATED }
  }
  const replaceRule = (rule: Recurring) => setRecurring((prev) => prev.map((r) => (r.id === rule.id ? rule : r)))

  const handleAddRecurring = async (formInput: RecurringInput, newTarget?: NewTarget) => {
    try {
      const { input, extra } = await withNewTarget(formInput, newTarget)
      const rule = await insertRecurring(input).catch((e: unknown) => {
        // Mục tiêu / khoản nợ đã tạo vẫn giữ — báo rõ để lần thử lại chọn nó, không tạo trùng
        if (newTarget) throw new Error(`Đã tạo ${newTargetLabel(newTarget)} nhưng chưa lưu được khoản định kỳ: ${errorMessage(e)}`)
        throw e
      })
      // Ghi ngay các tháng đã đến hạn. Lỗi ở bước này không mất khoản vừa lưu: lần mở app sau sẽ ghi bù.
      const applied = await applyRecurring(rule, todayISO(), remainingOf(rule, extra)).catch((e: unknown) => {
        setError(`Đã lưu khoản định kỳ nhưng chưa tạo được giao dịch: ${errorMessage(e)}`)
        return { rule, created: [], contributions: [] }
      })
      startTransition(() => {
        setRecurring((prev) => [...prev, applied.rule])
        addCreated(applied)
      })
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleToggleRecurring = async (rule: Recurring) => {
    try {
      const today = todayISO()
      // Tiếp tục: dời mốc lastPeriod để không ghi bù các tháng đã tạm dừng.
      const updated = await updateRecurring(rule.id, {
        active: !rule.active,
        lastPeriod: rule.active ? rule.lastPeriod : resumedLastPeriod(rule, today),
      })
      const applied = updated.active ? await applyRecurring(updated, today, remainingOf(updated)) : { rule: updated, created: [], contributions: [] }
      startTransition(() => {
        replaceRule(applied.rule)
        addCreated(applied)
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  /** Khoản nợ đã đủ (khoản định kỳ đã tự dừng) mà vừa xóa / hoãn lần trả → chạy lại; trả về rule mới nếu có đổi */
  const reopenIfSettled = async (rule: Recurring): Promise<Recurring | undefined> => {
    if (rule.active || !isRecurringDebt(rule) || remainingOf(rule) !== 0) return undefined
    return updateRecurring(rule.id, { active: true, lastPeriod: rule.lastPeriod })
  }

  /**
   * skip / unskip: hoãn kỳ tới (app bỏ qua kỳ đó, lịch dời một tháng) / bỏ hoãn kỳ hoãn gần nhất.
   * reverse / restore: kỳ đã tự ghi (quên hoãn trước ngày đến hạn) — hoãn = xóa lần tự ghi đó; bỏ hoãn = ghi lại.
   */
  const handleSkipRecurring = async (rule: Recurring, action: SkipAction) => {
    try {
      if (action === 'reverse' || action === 'restore') {
        const remaining = remainingOf(rule)
        const recorded = recordedSkip(rule, transactions, remaining, todayISO())
        // Hết hạn hoãn / đã đổi trạng thái ở thao tác khác → bỏ qua
        if (recorded === null || recorded.skipped !== (action === 'restore')) return
        if (action === 'reverse' && recorded.tx) {
          const id = recorded.tx.id
          await deleteTransaction(id)
          const reopened = await reopenIfSettled(rule)
          startTransition(() => {
            setTransactions((prev) => prev.filter((t) => t.id !== id))
            if (reopened) replaceRule(reopened)
          })
          return
        }
        const tx = await insertOccurrence(rule, { period: recorded.period, date: recorded.date, amount: recorded.amount })
        // Khoản nợ: ghi lại mà đủ → dừng như lúc app tự ghi lần cuối
        const settled = rule.active && remaining !== null && remaining - recorded.amount <= 0
        const updated = settled ? await updateRecurring(rule.id, { active: false, lastPeriod: rule.lastPeriod }) : rule
        startTransition(() => {
          setTransactions((prev) => [tx, ...prev].sort((a, b) => b.date.localeCompare(a.date)))
          replaceRule(updated)
        })
        return
      }
      const lastPeriod = action === 'skip' ? skippedLastPeriod(rule, todayISO()) : unskippedLastPeriod(rule)
      const updated = await updateRecurring(rule.id, { active: rule.active, lastPeriod })
      startTransition(() => replaceRule(updated))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const handleEditRecurring = async (id: string, formInput: RecurringInput, newTarget?: NewTarget) => {
    try {
      const { input, extra } = await withNewTarget(formInput, newTarget)
      const updated = await editRecurring(id, input).catch((e: unknown) => {
        if (newTarget) throw new Error(`Đã tạo ${newTargetLabel(newTarget)} nhưng chưa lưu được thay đổi: ${errorMessage(e)}`)
        throw e
      })
      // Dời tháng bắt đầu về trước → có thể phát sinh tháng đến hạn mới; lỗi ở đây để lần mở sau ghi bù
      const applied = await applyRecurring(updated, todayISO(), remainingOf(updated, extra)).catch((e: unknown) => {
        setError(`Đã lưu thay đổi nhưng chưa tạo được giao dịch định kỳ: ${errorMessage(e)}`)
        return { rule: updated, created: [], contributions: [] }
      })
      startTransition(() => {
        replaceRule(applied.rule)
        addCreated(applied)
      })
      return null
    } catch (e) {
      return errorMessage(e)
    }
  }

  const handleDeleteRecurring = async (id: string) => {
    try {
      await deleteRecurring(id)
      startTransition(() => {
        setRecurring((prev) => prev.filter((r) => r.id !== id))
        // DB xóa luôn các giao dịch / lần góp đã tạo từ khoản này (on delete cascade).
        setTransactions((prev) => prev.filter((tx) => tx.recurringId !== id))
        setContributions((prev) => prev.filter((c) => c.recurringId !== id))
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const debtRemaining = new Map(debts.map((d) => [d.id, debtProgress(d, transactions, todayISO()).remaining]))
  const page = (() => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage transactions={transactions} contributions={contributions} debts={debts} debtNames={debtNames} budgets={budgets} />
      case 'expenses':
        return (
          <ExpensesPage
            transactions={transactions}
            recurring={recurring}
            debtNames={debtNames}
            onAdd={handleAdd}
            onUpdate={handleUpdateTransaction}
            onDelete={handleDeleteTransaction}
            onUpdateContribution={handleUpdateContribution}
            onDeleteContribution={handleDeleteContribution}
            debtRemaining={debtRemaining}
            contributions={contributions}
            goalNames={goalNames}
          />
        )
      case 'history':
        return (
          <HistoryPage
            transactions={transactions}
            contributions={contributions}
            debtNames={debtNames}
            goalNames={goalNames}
            debtRemaining={debtRemaining}
            onUpdate={handleUpdateTransaction}
            onDelete={handleDeleteTransaction}
            onUpdateContribution={handleUpdateContribution}
            onDeleteContribution={handleDeleteContribution}
          />
        )
      case 'debts':
        return (
          <DebtsPage
            debts={debts}
            transactions={transactions}
            recurring={recurring}
            onAddDebt={handleAddDebt}
            onDeleteDebt={handleDeleteDebt}
            onEditDebt={handleUpdateDebt}
            onPay={handleAdd}
            onSkip={handleSkipRecurring}
          />
        )
      case 'recurring':
        return (
          <RecurringPage rules={recurring} debts={debts} transactions={transactions} goals={goals} contributions={contributions} onAdd={handleAddRecurring} onToggle={handleToggleRecurring} onSkip={handleSkipRecurring} onDelete={handleDeleteRecurring} onEdit={handleEditRecurring} />
        )
      case 'budgets':
        return <BudgetsPage budgets={budgets} transactions={transactions} onSave={handleSaveBudget} onRemove={handleRemoveBudget} />
      case 'savings':
        return (
          <SavingsPage
            goals={goals}
            contributions={contributions}
            recurring={recurring}
            onAddGoal={handleAddGoal}
            onEditGoal={handleEditGoal}
            onDeleteGoal={handleDeleteGoal}
            onContribute={handleContribute}
            onSkip={handleSkipRecurring}
          />
        )
      case null:
        return <NotFoundPage />
      default: {
        const unreachable: never = route
        return unreachable
      }
    }
  })()

  return (
    <>
      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-expense/30 bg-surface p-3 text-sm">
          <span className="text-expense">{error}</span>
          <button type="button" onClick={() => setError(null)} className={`rounded px-1 text-gray-500 ${focusRing}`}>
            Đóng
          </button>
        </div>
      )}
      {page}
    </>
  )
}
