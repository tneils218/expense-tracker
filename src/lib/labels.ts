import type { DebtDirection } from '../types/debt'
import type { Recurring } from '../types/recurring'
import type { ExpenseCategory, IncomeSource, Transaction } from '../types/transaction'

// Record<Union, string> buộc phải có đủ key: thêm danh mục mới mà quên nhãn → lỗi compile.
/** Loại khoản định kỳ (tab trong form) */
export const RECURRING_KIND_LABELS: Record<Recurring['kind'], string> = {
  expense: 'Khoản chi',
  income: 'Khoản thu',
  saving: 'Tiết kiệm',
}

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: 'Ăn uống',
  transport: 'Đi lại',
  housing: 'Nhà ở',
  shopping: 'Mua sắm',
  health: 'Sức khỏe',
  debt: 'Trả nợ',
  other: 'Khác',
}

export const SOURCE_LABELS: Record<IncomeSource, string> = {
  salary: 'Lương',
  bonus: 'Thưởng',
  investment: 'Đầu tư',
  debt: 'Thu nợ',
  other: 'Khác',
}

/** Nhãn hiển thị của một giao dịch; trả nợ kèm tên chủ nợ nếu khoản nợ còn tồn tại. */
export function transactionLabel(tx: Transaction, debtNames: ReadonlyMap<string, string>): string {
  // Khoản nợ có thể đã bị xóa — lần trả / thu vẫn là tiền đã chuyển thật nên giữ lại, chỉ mất tên.
  const withName = (base: string, debtId: string | null) => {
    const name = debtId === null ? undefined : debtNames.get(debtId)
    return name ? `${base} ${name}` : base
  }
  if (tx.kind === 'income') return tx.source === 'debt' ? withName(SOURCE_LABELS.debt, tx.debtId) : SOURCE_LABELS[tx.source]
  if (tx.category === 'debt') return withName(CATEGORY_LABELS.debt, tx.debtId)
  return CATEGORY_LABELS[tx.category]
}

/** Chữ hiển thị theo chiều khoản nợ — đủ key cho cả hai chiều (thiếu là lỗi compile). */
export const DEBT_COPY: Record<
  DebtDirection,
  {
    tab: string
    person: string
    amount: string
    startDate: string
    startedOn: string
    paid: string
    pay: string
    payAll: string
    done: string
    add: string
    remaining: string
    payAmountFor: string
    payDateFor: string
    progressOf: string
    noun: string
    empty: string
  }
> = {
  owe: {
    tab: 'Mình nợ',
    person: 'Nợ ai',
    amount: 'Số tiền nợ (VND)',
    startDate: 'Ngày vay',
    startedOn: 'Vay ngày',
    paid: 'Đã trả',
    pay: 'Trả',
    payAll: 'Trả hết',
    done: 'Đã trả xong',
    add: 'Thêm khoản nợ',
    remaining: 'Còn phải trả',
    payAmountFor: 'Số tiền trả cho',
    payDateFor: 'Ngày trả cho',
    progressOf: 'Tiến độ trả nợ',
    noun: 'khoản nợ',
    empty: 'Chưa có khoản nợ nào. Thêm khoản nợ để theo dõi số còn phải trả.',
  },
  lent: {
    tab: 'Người khác nợ mình',
    person: 'Ai nợ mình',
    amount: 'Số tiền cho vay (VND)',
    startDate: 'Ngày cho vay',
    startedOn: 'Cho vay ngày',
    paid: 'Đã thu',
    pay: 'Thu',
    payAll: 'Thu hết',
    done: 'Đã thu đủ',
    add: 'Thêm khoản cho vay',
    remaining: 'Người khác còn nợ bạn',
    payAmountFor: 'Số tiền thu từ',
    payDateFor: 'Ngày thu từ',
    progressOf: 'Tiến độ thu nợ',
    noun: 'khoản cho vay',
    empty: 'Chưa có ai nợ bạn. Thêm khoản cho vay để theo dõi số người khác còn nợ.',
  },
}
