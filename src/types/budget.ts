import type { RegularExpenseCategory } from './transaction'

/** Hạn mức chi mỗi tháng của một danh mục (giống nhau cho mọi tháng). */
export interface Budget {
  id: string
  category: RegularExpenseCategory
  amount: number // VND, > 0
}
