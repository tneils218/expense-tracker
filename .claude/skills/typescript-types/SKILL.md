---
name: typescript-types
description: Quy ước TypeScript strict của dự án expense-tracker. Dùng TRƯỚC khi thêm hoặc sửa type, model dữ liệu, type guard, props, state của form/action, hoặc bất cứ khi nào gặp lỗi tsc (exactOptionalPropertyTypes, noUncheckedIndexedAccess, erasableSyntaxOnly).
---

# TypeScript types — expense-tracker

Cấu hình: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `verbatimModuleSyntax`. Kiểm tra bằng `npm run typecheck`.

## Thứ tự làm việc: type trước, UI sau
1. Mô hình dữ liệu trong `src/types/` (chỉ type + hằng `as const`).
2. Logic thuần trong `src/lib/` kèm test `*.test.ts` cạnh file.
3. Hook trong `src/hooks/`, component trong `src/components/`.

## Luật cứng
- **Không `any`.** Dữ liệu chưa biết (localStorage, JSON, URL, FormData, API) → `unknown` → thu hẹp bằng type guard trong `src/lib/validate.ts`. Dòng Supabase đi qua `src/lib/rows.ts` (`rowToX` dựng object `unknown` rồi kiểm tra bằng guard).
- **Kiểu bảng Supabase** (`src/types/database.ts`) dùng `type`, không `interface`: supabase-js ràng buộc bằng `Record<string, unknown>`, interface không gán vào được → Insert thành `never`. Hàm tạo dữ liệu insert khai báo kiểu trả về tường minh (`TransactionInsert`).
- **Hạn chế `as`.** Chỉ chấp nhận khi có comment giải thích vì sao an toàn. `as const` thì luôn được.
- **Không `enum`, `namespace`, parameter property** (`erasableSyntaxOnly`). Dùng mảng `as const` + union.
- **Import type** bằng `import type` / `type X` inline (`verbatimModuleSyntax`).

## Mẫu dùng trong dự án

### Union từ mảng hằng — một nguồn sự thật
```ts
export const EXPENSE_CATEGORIES = ['food', 'transport'] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
```
Mảng dùng để render `<option>`, type dùng để kiểm tra — thêm phần tử là cả hai cùng cập nhật.

### Discriminated union + exhaustive check
Phân nhánh theo `kind` bằng `switch`, nhánh `default` gán vào `never`:
```ts
default: { const unreachable: never = tx; return unreachable }
```
Thêm biến thể mới mà quên xử lý → lỗi compile.

### Type guard cho dữ liệu ngoài
```ts
export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(v)
}
```
Guard cho object: kiểm tra `typeof v === 'object' && v !== null`, rồi từng field, rồi phân nhánh theo discriminant.

### Map nhãn đủ key
`Record<ExpenseCategory, string>` — thiếu key là lỗi compile. Nhãn hiển thị nằm ở `src/lib/labels.ts`.

### Omit giữ nguyên union
`Omit<Expense | Income, 'id'>` làm mất union. Dùng `DistributiveOmit` (đã có trong `src/types/transaction.ts`).

### Template literal type cho giá trị mã hóa
`` type CategoryFilter = `expense:${ExpenseCategory}` | `income:${IncomeSource}` `` — parse từ string phải đi qua hàm parse có kiểm tra, không cast.

## Bẫy compiler thường gặp
| Lỗi | Cách sửa |
|---|---|
| `exactOptionalPropertyTypes`: gán `note: undefined` cho `note?: string` | Spread có điều kiện: `...(note ? { note } : {})` |
| `noUncheckedIndexedAccess`: `arr[0]` / `split(':')[1]` là `T \| undefined` | Thu hẹp (guard nhận `unknown` xử lý luôn `undefined`), hoặc kiểm tra trước khi dùng |
| `formData.get()` trả `FormDataEntryValue \| null` | `typeof v === 'string' ? v.trim() : ''` (helper `formText` trong `src/lib/transactionForm.ts`) |
| Props mảng | Khai báo `readonly T[]` để component không mutate |

## Type cho React
- Props: `interface Props` ngay trên component, không export trừ khi file khác cần.
- State của `useActionState`: discriminated union theo `status`, ví dụ `{ status: 'idle' } | { status: 'error'; message: string; fields: RawFields }`. Truyền generic tường minh: `useActionState<FormState, FormData>(...)`.
- Callback bất đồng bộ trả `Promise<void>`; callback đồng bộ trả `void`.
- Hook generic trả tuple giống `useState`: `[T, Dispatch<SetStateAction<T>>]`.

## Checklist trước khi xong
- [ ] `npm run typecheck` sạch
- [ ] Không có `any`, mọi `as` (trừ `as const`) đều có lý do
- [ ] Dữ liệu từ ngoài đều qua type guard
- [ ] Logic mới trong `src/lib/` có test
