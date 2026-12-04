# Expense Tracker — luyện React 19 + TypeScript

## Chạy
```bash
npm run dev        # dev server
npm test           # vitest (watch)
npm run typecheck  # tsc -b
npm run lint       # oxlint
```

## Stack
React 19 + React Compiler · Vite · TypeScript strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) · Tailwind v4 · Vitest + Testing Library

## Lộ trình bài tập
- [x] **1. `summarize()`** — `src/lib/summary.ts`. Bỏ `.skip` trong test rồi làm cho xanh.
- [x] **2. `useLocalStorage<T>()`** — `src/hooks/useLocalStorage.ts`. Generic hook, xử lý JSON lỗi.
- [x] **3. `<TransactionForm />`** — chọn thu/chi → hiện select tương ứng (category / source). Dùng `<form action>` + `useActionState`, validate amount > 0.
- [x] **4. `<TransactionList />`** — hiển thị, xóa. Thử `useOptimistic`.
- [x] **5. Bộ lọc** — theo tháng (`toMonthKey`) và danh mục. State lọc nên để trong URL search params?
- [x] **6. `<SummaryCards />`** — dùng `summarize()` cho danh sách đã lọc.
- [x] **7. Test component** — 1 test cho form bằng `@testing-library/user-event`.
- [x] **8. Quản lý nợ** — thêm khoản nợ, trả từng phần / trả hết, theo dõi số còn lại và hạn trả. Mỗi lần trả là một giao dịch chi `category: 'debt'` kèm `debtId` (`src/lib/debt.ts`, `src/pages/DebtsPage.tsx`, `src/components/Debt*.tsx`).
- [x] **9. Trang & đăng nhập** — router nhỏ dựa trên History API (`/`, `/chi-tieu`, `/no`), đăng ký/đăng nhập.
- [x] **10. Supabase** — Auth + Postgres + RLS, mỗi tài khoản có dữ liệu riêng trên máy chủ.
- [x] **11. Khoản định kỳ** (`/dinh-ky`) — lương, tiền nhà… tự ghi mỗi tháng vào ngày đã chọn (`src/lib/recurring.ts`, `src/pages/RecurringPage.tsx`). Ô số tiền gợi ý ×1.000 / ×10.000 / … khi gõ (`src/components/AmountInput.tsx`).
- [x] **12. Giao diện sáng / tối** — nút Sáng / Tối / Theo hệ thống ở header, lưu trong localStorage (`src/lib/theme.ts`, token dark trong `src/index.css`).
- [x] **13. Sửa dữ liệu** — nút bút chì trên khoản nợ, mục tiêu, khoản định kỳ mở hộp thoại (`EditDialog`, dùng lại form thêm mới với `initial`). Giao dịch và lần góp / rút thì không sửa (xem **Sổ chỉ ghi thêm**).
- [x] **14. Ngân sách** (`/ngan-sach`) — hạn mức chi mỗi tháng theo danh mục, cảnh báo sắp hết (≥ 80%) / vượt; hiện cả ở card "Chi theo danh mục" trên Tổng quan (`src/lib/budget.ts`).
- [x] **15. Người khác nợ mình** — trang Nợ có hai tab (`?loai=cho-vay`); khoản cho vay được thu bằng khoản thu nguồn "Thu nợ" (`debts.direction`, `src/lib/debt.ts`).
- [x] **16. Mục tiêu tiết kiệm** (`/tiet-kiem`) — đặt số cần có và hạn, góp / rút, gợi ý số cần để dành mỗi tháng; tiền để dành không tính là chi tiêu nhưng trừ vào **Số dư** (trang Chi tiêu) và **Còn lại trong tháng** (Tổng quan); các lần góp / rút hiện trong danh sách giao dịch, lọc riêng bằng "Tiết kiệm" (`src/lib/goals.ts`, `summarize` trong `src/lib/summary.ts`).

## Backend: Supabase
- **Đăng nhập:** Supabase Auth (email + mật khẩu). Phiên đọc qua `useSyncExternalStore` (`src/lib/authStore.ts`); component chỉ biết interface `Auth` (`src/hooks/useAuth.ts`).
- **Dữ liệu:** bảng `transactions`, `debts` (cột `direction`: `owe` mình nợ / `lent` cho vay), `recurring`, `budgets`, `savings_goals`, `goal_contributions` (Postgres) với **Row Level Security** — mỗi tài khoản chỉ đọc/ghi được dòng của mình. Schema: file `supabase/migrations/20261204000000_init.sql` (tạo DB mới chỉ cần file này); DB đã tạo trước đó chạy thêm `20261205040000_direct_edit.sql`.
- **Chi tiêu / Lịch sử:** trang Chi tiêu chỉ hiện 10 dòng mới nhất (`recentEntries` trong `src/lib/ledger.ts`); trang **Lịch sử** (`/lich-su`) hiện đủ, kèm bộ lọc tháng / danh mục (trong URL) và tổng kết theo bộ lọc.
- **Sổ giao dịch:** mỗi dòng (giao dịch, lần góp / rút) có nút **Sửa**: sửa số tiền / ngày / ghi chú hoặc xóa trực tiếp trên chính dòng đó, không sinh dòng mới. Xóa phải xác nhận qua hộp thoại riêng (mặc định focus vào Hủy). Lần tự ghi của khoản định kỳ: giữ đúng ngày của kỳ; **xóa = hoãn kỳ đó** (`last_period` đã qua kỳ đó nên app không ghi lại). Lần trả / thu nợ không sửa tăng quá số nợ còn lại; lần góp / rút không làm số dư mục tiêu âm. Xóa nguồn (khoản nợ, khoản định kỳ, mục tiêu) thì xóa theo các dòng của nó (on delete cascade).
- **Hoãn kỳ đã tự ghi:** quên hoãn trước ngày đến hạn thì kỳ gần nhất đã tự ghi (thu / chi / trả / thu nợ) vẫn hoãn được tới trước ngày đến hạn kỳ sau, ở thẻ nợ / mục tiêu, tab **Lịch sử** của khoản định kỳ hoặc bằng Xóa trong sổ: app xóa lần ghi đó; dải lịch hiện kỳ đó là "Hoãn". Bỏ hoãn = ghi lại (cùng `recurring_id` + `period`). Hoãn lần trả cuối của khoản nợ đã đủ thì khoản định kỳ chạy lại (`recordedSkip` trong `src/lib/recurring.ts`).
- **Truy cập:** mọi lệnh gọi nằm trong `src/lib/api.ts`; dòng DB ↔ kiểu của app ở `src/lib/rows.ts` (có type guard).
- **Tải dữ liệu:** `use()` + `<Suspense>` (`src/lib/userDataResource.ts`), lỗi thì `ErrorBoundary` hiện nút Thử lại.
- **Sửa khoản định kỳ:** hộp thoại có 2 tab — loại hiện tại (form sửa, không đổi được thu / chi / tiết kiệm) và **Lịch sử** (dải lịch các kỳ, hoãn / bỏ hoãn, các lần đã tự ghi). Card trong danh sách chỉ còn lịch và lần tới (`RecurringTabs`).
- **Khoản định kỳ:** mỗi lần tải dữ liệu, app tạo giao dịch cho các tháng đã đến hạn mà chưa tạo (`syncRecurring` trong `src/lib/userDataResource.ts`) rồi ghi `last_period`. Ràng buộc `unique (recurring_id, period)` chặn ghi trùng kể cả khi mở 2 tab. Tạm dừng rồi tiếp tục thì không ghi bù các tháng đã dừng; xóa khoản thì xóa luôn các giao dịch đã tạo từ nó. Khoản định kỳ có thể gắn với khoản nợ / cho vay ("Trả nợ" / "Thu nợ"): mỗi tháng tự ghi một lần trả / thu, không vượt số còn lại, đủ thì tự tạm dừng (`planOccurrences` trong `src/lib/recurring.ts`). Loại "Tiết kiệm" tự góp vào một mục tiêu (ghi vào `goal_contributions`, không phải giao dịch), không vượt số còn thiếu, đạt thì tự dừng. Chọn "+ Tạo mục tiêu mới" / "+ Tạo khoản nợ mới" / "+ Tạo khoản cho vay mới" ngay trong form định kỳ thì app tạo mục tiêu (trang Tiết kiệm) hoặc khoản nợ (trang Nợ) trước, rồi mới tạo khoản định kỳ trỏ tới nó. Khoản trả nợ / thu nợ / tiết kiệm hiện ngày dự kiến xong; "Hoãn kỳ …" bỏ qua kỳ tới (dời `last_period` lên tháng đó, không cần cột mới), lịch và ngày dự kiến dời một tháng; "Bỏ hoãn" lùi lại (`skippedLastPeriod`, `payoffEstimate` trong `src/lib/recurring.ts`).
- Key localStorage của phiên bản cũ (trước khi có Supabase) được xóa khi app khởi động (`src/lib/localData.ts`).

### Cài đặt
1. `cp .env.example .env.local` rồi điền URL + **publishable key** (Project Settings → API). Không dùng secret/service_role key.
2. Tạo bảng: `npm run db:login` → `npm run db:link` → `npm run db:push` (xem mục **Migration bằng CLI** bên dưới). Hoặc dán cả file `supabase/migrations/20261204000000_init.sql` vào Supabase → **SQL Editor** rồi Run.
3. Supabase → Authentication → **URL Configuration**: Site URL = địa chỉ app (dev: `http://localhost:5173`), thêm vào Redirect URLs.
4. (Khi dev) Authentication → Sign In / Providers → Email: tắt **Confirm email** nếu không muốn xác nhận qua thư (SMTP mặc định của Supabase chỉ gửi vài thư mỗi giờ).

### Migration bằng CLI
Supabase CLI đã có trong devDependencies (`npx supabase …`). Các lệnh:

| Lệnh | Việc |
|---|---|
| `npm run db:login` | Đăng nhập Supabase (mở trình duyệt, lưu token trên máy) — một lần |
| `npm run db:link` | Chọn project để liên kết — một lần mỗi máy (lưu ở `supabase/.temp`, không commit) |
| `npm run db:new -- ten_thay_doi` | Tạo file `supabase/migrations/<thời gian>_ten_thay_doi.sql` rỗng để viết SQL |
| `npm run db:status` | So sánh migration trên máy với lịch sử đã chạy trên Supabase |
| `npm run db:push:dry` | Xem sẽ chạy những file nào (không thay đổi gì) |
| `npm run db:push` | Chạy các migration chưa chạy lên Supabase |

- Lệnh có `--remote` sẽ hỏi **mật khẩu database** (đặt lúc tạo project; quên thì Project Settings → Database → Reset password). Gõ khi được hỏi, hoặc `export SUPABASE_DB_PASSWORD=…` trong terminal — **không** ghi vào file trong repo.
- Đang dùng SQL Editor (mạng chặn cổng 5432/6543 nên CLI treo ở "Initialising login role…"): chạy file migration mới theo thứ tự tên.
- Không sửa file migration đã chạy; muốn đổi schema thì tạo file mới bằng `db:new`.
- **Tạo lại DB từ đầu** (xóa hết dữ liệu): bỏ comment khối "Tạo lại từ đầu" ở đầu file init, chạy cả file trong SQL Editor, rồi comment lại. Nếu dùng CLI, lịch sử migration trên Supabase còn tên các file cũ đã gộp → dọn một lần:
  ```sh
  npx supabase migration repair --status reverted 20261204000100 20261204000200 20261204032756 20261204100000 20261204110000 20261204120000 20261204130000 --remote
  npx supabase migration repair --status applied 20261204000000 --remote
  npm run db:status   # chỉ còn một dòng 20261204000000
  ```

### Test
Test không gọi Supabase: `vi.mock` thay `lib/authStore` và `lib/api` bằng bản giả trong bộ nhớ (`src/test/fake*.ts`) có cùng chữ ký hàm.

Router dùng History API → khi deploy, server phải trả `index.html` cho mọi đường dẫn (Vite dev/preview đã làm sẵn).

## Quy tắc
- Không `any`. Dữ liệu chưa biết → `unknown` rồi thu hẹp.
- Không tự viết `useMemo`/`useCallback` — React Compiler lo.
- Type trước, UI sau.

## Skill cho Claude Code
Trong `.claude/skills/`:
- `typescript-types` — quy ước type strict của dự án.
- `react-ui` — quy ước component, form, style, test.
- `frontend-design` — hướng thẩm mỹ, bản gốc của Anthropic ([anthropics/skills](https://github.com/anthropics/skills), Apache 2.0, giữ nguyên kèm `LICENSE.txt`).
