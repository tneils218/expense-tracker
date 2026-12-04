// Kiểu của các bảng Supabase — viết tay theo supabase/migrations/*.sql.
// Có thể sinh tự động: `npx supabase gen types typescript --project-id <ref> > src/types/database.ts`
// Dùng `type` thay vì `interface`: supabase-js ràng buộc bảng bằng Record<string, unknown>,
// mà interface không có index signature ngầm nên không gán vào được (Insert sẽ thành never).
// Dòng từ DB vẫn đi qua type guard (src/lib/rows.ts) trước khi thành Transaction/Debt.

export type TransactionRow = {
  id: string
  user_id: string
  kind: string
  category: string | null
  source: string | null
  debt_id: string | null
  recurring_id: string | null
  /** 'yyyy-mm' của khoản định kỳ đã sinh ra giao dịch này */
  period: string | null
  /** Dòng điều chỉnh: id giao dịch gốc; amount là phần chênh lệch (có thể âm) */
  adjusts_id: string | null
  amount: number
  date: string
  note: string | null
  created_at: string
}

export type DebtRow = {
  id: string
  user_id: string
  direction: string
  creditor: string
  amount: number
  start_date: string
  due_date: string | null
  note: string | null
  created_at: string
}

export type RecurringRow = {
  id: string
  user_id: string
  name: string
  kind: string
  category: string | null
  source: string | null
  amount: number
  day_of_month: number
  start_month: string
  last_period: string | null
  active: boolean
  debt_id: string | null
  goal_id: string | null
  note: string | null
  created_at: string
}

export type BudgetRow = {
  id: string
  user_id: string
  category: string
  amount: number
  created_at: string
}

export type SavingsGoalRow = {
  id: string
  user_id: string
  name: string
  target: number
  deadline: string | null
  note: string | null
  created_at: string
}

export type GoalContributionRow = {
  id: string
  user_id: string
  goal_id: string
  amount: number
  date: string
  note: string | null
  recurring_id: string | null
  period: string | null
  adjusts_id: string | null
  created_at: string
}

/** Cột được phép gửi lên khi insert: id, user_id, created_at do DB tự điền. */
type InsertOf<Row> = Omit<Row, 'id' | 'user_id' | 'created_at'> & { id?: string }
// Lưu ý: transactions.recurring_id / period vẫn bắt buộc trong Insert → giao dịch tay gửi null rõ ràng.

export type Database = {
  public: {
    Tables: {
      transactions: {
        Row: TransactionRow
        Insert: InsertOf<TransactionRow>
        Update: Partial<InsertOf<TransactionRow>>
        Relationships: []
      }
      debts: {
        Row: DebtRow
        Insert: InsertOf<DebtRow>
        Update: Partial<InsertOf<DebtRow>>
        Relationships: []
      }
      budgets: {
        Row: BudgetRow
        Insert: InsertOf<BudgetRow>
        Update: Partial<InsertOf<BudgetRow>>
        Relationships: []
      }
      savings_goals: {
        Row: SavingsGoalRow
        Insert: InsertOf<SavingsGoalRow>
        Update: Partial<InsertOf<SavingsGoalRow>>
        Relationships: []
      }
      goal_contributions: {
        Row: GoalContributionRow
        Insert: InsertOf<GoalContributionRow>
        Update: Partial<InsertOf<GoalContributionRow>>
        Relationships: []
      }
      recurring: {
        Row: RecurringRow
        // active, last_period có default trong DB → không bắt buộc khi insert
        Insert: Omit<InsertOf<RecurringRow>, 'active' | 'last_period'> & { active?: boolean; last_period?: string | null }
        Update: Partial<InsertOf<RecurringRow>>
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
