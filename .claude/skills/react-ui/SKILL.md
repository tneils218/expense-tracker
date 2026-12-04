---
name: react-ui
description: Quy ước xây UI cho expense-tracker (React 19 + React Compiler + Tailwind v4 + Testing Library). Dùng khi tạo hoặc sửa component, form, danh sách, bộ lọc, layout, style, hoặc test component. Về hướng thẩm mỹ (màu, font, bố cục) thì dùng thêm skill frontend-design.
---

# React UI — expense-tracker

Stack: React 19, React Compiler (babel), Vite, Tailwind v4 (`@import "tailwindcss"` trong `src/index.css`), Vitest + Testing Library + user-event. Type theo skill `typescript-types`.

## Trước khi code UI
1. Type và logic đã có trong `src/types/` và `src/lib/` (có test) — component chỉ ghép và hiển thị.
2. Thay đổi lớn về giao diện → làm theo skill `frontend-design` trước: lập bảng token (màu, font, bố cục), soát lại xem có rơi vào mẫu mặc định không, rồi mới code.

## Cấu trúc
- Trang trong `src/pages/` (`XxxPage`), khối dùng lại trong `src/components/`. Export có tên (`export function X`). File component **chỉ export component** (luật `only-export-components`); hàm/hằng dùng chung đưa sang `src/lib/`.
- `App.tsx`: `useAuth` (`loading` / `signedOut` → `LoginPage` / `signedIn`) → `<AuthedApp key={user.id}>` → `ErrorBoundary` + `Suspense` → `UserDataApp` đọc dữ liệu bằng `use(loadUserData(userId))`, giữ trong `useState` và chọn trang theo `useRoute()`. `key` bắt buộc để đổi tài khoản là mount lại. Chưa cần Context.
- **Dữ liệu server:** component không gọi Supabase; mọi lệnh ở `src/lib/api.ts`. Bảng mới → `npm run db:new -- ten` tạo file migration mới (không sửa file đã chạy), `npm run db:push` để chạy, cập nhật `src/types/database.ts`, `src/lib/rows.ts`, guard trong `validate.ts` và `src/test/fakeApi.ts`. Mẫu ghi: `await api(...)` thành công → `startTransition(() => setState(...))`; lỗi → handler trả chuỗi lỗi cho form (`Promise<string | null>`) hoặc hiện banner `role="alert"`. Không cập nhật state trước khi server xác nhận (trừ `useOptimistic` khi xóa).
- Promise đưa vào `use()` phải được cache (`userDataResource.ts`); tạo promise mới trong render làm Suspense treo mãi.
- State chỉ một trang dùng thì đặt trong trang đó (ví dụ `useUrlFilters` trong `ExpensesPage`).
- **Chuyển trang:** thêm route vào `ROUTES` + `ROUTE_LABELS` (`src/lib/routes.ts`) và một `case` trong `AuthedApp` (có exhaustive check). Link nội bộ dùng `<Link href>` (`src/components/Link.tsx`), không dùng `<a>` trần.
- **Tiêu đề tab:** mỗi trang render `<title>` (React 19 tự đưa lên `<head>`). Con của `<title>` phải là **một chuỗi**: `` <title>{`${a} · Quản lý chi tiêu`}</title> ``, không viết `{a} · chữ`.
- Mỗi trang có đúng một `<h1>`; khối bên trong dùng `<section aria-labelledby>` + `<h2>`.
- Giá trị suy ra (danh sách đã lọc, tổng kết) tính thẳng trong render.

## Quy ước React 19
- **Không `useMemo` / `useCallback` / `memo`** — React Compiler lo.
- **Form:** `<form action={formAction}>` + `useActionState`. Validate trong action (parser ở `src/lib/`), lỗi trả về qua state. React tự reset form sau submit → khi lỗi trả lại giá trị thô và dùng `defaultValue`. Input không điều khiển là mặc định; chỉ điều khiển (`value` + `onChange`) khi giá trị đó làm đổi UI (ví dụ select loại thu/chi).
- **Nút đang chạy:** dùng `isPending` từ `useActionState` hoặc `useFormStatus` để `disabled`.
- **Optimistic:** `useOptimistic` gọi bên trong action / transition. Cập nhật state sau `await` phải bọc `startTransition`.
- **State ngoài React** (URL, localStorage, sự kiện window): đọc bằng `useSyncExternalStore`, không đồng bộ bằng `useEffect` + `setState`.
- `useEffect` chỉ để đồng bộ RA ngoài (ghi localStorage, ...), không để tính state.
- Key của list là `id` ổn định, không dùng index.

## Style (Tailwind v4)
- Utility class trực tiếp trong JSX. Màu/font dùng chung khai báo bằng `@theme` trong `src/index.css`, ví dụ `--color-income`, `--color-expense` → dùng `text-income`, không rải mã hex.
- Token (`src/index.css`, bảng màu lấy từ tiền polymer VN): chữ/nút `accent` (teal), `income`, `expense`; dấu biểu đồ `chart-income`, `chart-expense`, `chart-prev`, `chart-track`, `chart-grid`, `chart-axis` — **không dùng màu `chart-*` cho chữ** (không đủ tương phản). Thang `gray-*` đã được nhuộm theo tông chữ, cứ dùng `gray-*`. Font: Be Vietnam Pro (`font-sans`). Chuỗi class lặp lại lấy từ `src/lib/styles.ts` (`focusRing`, `controlClass`, `fieldClass`, `colorTransition`) — đừng chép lại.
- **Dark mode:** `<html data-theme="light|dark">` (đặt bởi `src/lib/theme.ts` + script trong `index.html`), nút chọn là `ThemeToggle`. Khối `:root[data-theme="dark"]` trong `src/index.css` đổi **giá trị** token (gray đảo chiều, accent/income/expense sáng hơn, chart-* đã validate với `--mode dark --surface #17201c`) → component **không** dùng class `dark:`. Vì vậy: nền card dùng `bg-surface` (không `bg-white`), chữ trên nền accent dùng `text-on-accent` (không `text-white`), nét SVG viền dùng `var(--color-surface)`. Thêm màu mới thì khai báo cả bản light và dark, kiểm tra tương phản trên cả hai.
- Bố cục: khối chính của trang không đóng khung; khối phụ là card `rounded-xl border border-gray-200 bg-surface`, không đổ bóng. Trang dạng form (Chi tiêu, Nợ) gói trong `max-w-3xl`. Lưới nhiều cột luôn có `grid-cols-1` ở màn hẹp (nếu không, SVG làm cột giãn ra).
- Không dùng dấu `·` ghép chuỗi trong giao diện.
- **Thành phần dùng chung:** dòng giao dịch → `TransactionRow` (icon danh mục trong vòng tròn nhuộm thu/chi); chọn một trong nhiều → `ChoiceChips` (radio thật, dạng chip có icon); icon theo danh mục ở `src/lib/icons.ts` (`Record<Union, LucideIcon>`, thiếu icon là lỗi compile). Icon tra từ bảng thì render bằng `createElement(...)`, không gán vào biến viết hoa trong render (lint `static-components`). Icon trang trí luôn `aria-hidden`; nút chỉ có icon phải có `aria-label`.
- **Ô nhập / select / date:** dùng `controlClass` / `fieldClass` (= lớp `.field` trong `src/index.css`, token `--color-field*`, `--radius-field`). Lớp này lo viền, focus, mũi tên select, icon lịch — đừng tự viết lại border/ring cho ô nhập. Chọn ngày dùng `DatePicker` (gõ `dd/mm/yyyy` hoặc mở lịch react-day-picker locale `vi`, gửi ISO qua input ẩn). **Không** dùng `<input type="date">` / `type="month"` / select ngày-tháng tự ghép (khoản định kỳ cũng chỉ dùng một ô "Ngày bắt đầu"): chữ và định dạng theo ngôn ngữ trình duyệt (hiện "December 2026", mm/dd/yyyy). Theme lịch nằm ở `.rdp-root` trong `src/index.css` (CSS gốc của thư viện import ở đầu file, trước theme). Test gõ ngày dạng `04/12/2026`. Hiển thị tháng qua `monthLabel` ("Tháng 12/2026"), không in thẳng `yyyy-mm`.
- **Sổ giao dịch (Chi tiêu):** không sửa trực tiếp; mọi dòng gốc có nút Điều chỉnh mở `AdjustForm` ngay tại sổ. Nhập tay (giao dịch, lần góp) → điều chỉnh một lần (`adjustsId`) hoặc xóa hẳn (số đúng = 0 cũng là xóa). Lần tự ghi (`recurringId`) → điều chỉnh một lần, kỳ gần nhất còn hạn có Hoãn / Bỏ hoãn kỳ này (`recordedSkip`); không xóa. Dòng điều chỉnh chỉ có icon mờ.
- **Sửa dữ liệu (khoản nợ, mục tiêu, khoản định kỳ):** không tạo form sửa riêng — form thêm mới nhận `initial?` (điền sẵn, nút "Lưu thay đổi", prop gửi là `onSubmit`) và được bọc trong `EditDialog` (`<dialog>` + `showModal()`: bẫy focus, Esc, nền mờ có sẵn). Render dialog = mở, gỡ = đóng; đóng sau khi lưu thành công bằng `startTransition(() => setEditing(null))`. Test: jsdom thiếu `showModal`, `src/test/setup.ts` đã có bản giả.
- **Trạng thái cảnh báo** (ngân sách sắp hết / vượt): token `warning` (chữ) + `chart-warning` (thanh), luôn kèm icon + chữ (`BudgetStatusText`).
- **Ô số tiền:** luôn dùng `AmountInput` (gợi ý ×1.000… và xem trước số đã định dạng), không dùng `<input type="number">` trần. Nhãn gắn bằng `htmlFor` vì hàng chip gợi ý không được nằm trong `<label>`.
- Ký hiệu/chữ trang trí đặt **ngoài** `<label>` (dùng `htmlFor` + `useId`), nếu không nó thành một phần tên của ô nhập.
- **Biểu đồ:** đọc skill `dataviz` trước. Màu chuỗi mới phải chạy validator của nó. Dùng `src/components/charts/` (`Legend`, `ChartTooltip`, `ChartTable`, `useElementWidth`, `niceTicks`/`linear`/`columnPath` trong `src/lib/chartScale.ts`). Mỗi biểu đồ có: chú giải (≥ 2 chuỗi), tooltip khi hover **và** focus bàn phím, bảng số liệu thay thế. Số liệu tính trong `src/lib/dashboard.ts` (có test), component chỉ vẽ.
- Ý nghĩa màu nhất quán: thu = xanh lá, chi = đỏ, số âm = đỏ. Đừng chỉ dựa vào màu — luôn có dấu `+` / `−`.
- Responsive từ mobile trở lên (`sm:`, `md:`); grid tổng kết phải xuống 1 cột trên màn hẹp.
- Focus bàn phím luôn nhìn thấy (`focus-visible:ring-2`), tôn trọng `motion-reduce:`.

## Nợ hai chiều & tiết kiệm
- Khoản nợ có `direction`: `owe` (mình nợ, trả bằng khoản chi `category: 'debt'`) / `lent` (cho vay, thu bằng khoản thu `source: 'debt'`). Kiểm tra bằng `isDebtLinked(tx)`, lọc bằng `debtsOf(debts, dir)`.
- Chữ khác nhau theo chiều nằm trong `DEBT_COPY` (`src/lib/labels.ts`) — không rải `dir === 'lent' ? … : …` trong JSX.
- Nguồn thu `'debt'` không cho chọn tay trong form thu chi: chip dùng `REGULAR_INCOME_SOURCES`. Riêng form định kỳ có thêm chip "Trả nợ" / "Thu nợ" (khi đã có khoản nợ đúng chiều) kèm ô chọn khoản nợ; gọi `applyRecurring` luôn truyền `ruleRemaining(...)` để không trả vượt. Khoản định kỳ `kind: 'saving'` góp vào mục tiêu: `applyRecurring` trả cả `contributions`, không tạo giao dịch.
- Mục tiêu tiết kiệm: góp/rút là `GoalContribution` (số âm = rút), không phải giao dịch → không ảnh hưởng số "còn lại" của tháng. Logic ở `src/lib/goals.ts`.

## Truy cập & chữ
- Mọi input/select nằm trong `<label>` có chữ, hoặc có `aria-label`. Test tìm phần tử theo nhãn — thiếu nhãn là test khó viết.
- Thông báo lỗi dùng `role="alert"`; nói rõ sai gì và sửa thế nào ("Số tiền phải lớn hơn 0").
- Chữ hiển thị bằng tiếng Việt, viết hoa đầu câu. Nút ghi đúng hành động ("Thêm", "Xóa", "Xóa bộ lọc").
- Tiền luôn qua `formatVND`, ngày lưu dạng ISO `yyyy-mm-dd`, tháng qua `toMonthKey`.
- Trạng thái rỗng phải có chữ hướng dẫn, không để trống.

## Test component
- File `X.test.tsx` cạnh component. `const user = userEvent.setup()` rồi `await user.type/click/selectOptions`.
- Query theo thứ tự ưu tiên: `getByRole` → `getByLabelText` → `getByText`. Không dùng `data-testid` nếu tránh được.
- Callback mock bằng `vi.fn()`, kiểm tra bằng `toHaveBeenCalledExactlyOnceWith(...)` với object đúng kiểu.
- Mỗi form ít nhất: 1 test đường thành công + 1 test validate lỗi.
- Sau một lần submit, React xóa form bằng `form.reset()` nhưng user-event vẫn nhớ giá trị cũ → gọi `await user.clear(input)` trước khi gõ lại, nếu không chữ mới bị nối vào chữ cũ.
- `src/test/setup.ts` xóa localStorage và đưa URL về `/` sau mỗi test.
- Test cấp App: `vi.mock('./lib/authStore', () => import('./test/fakeAuthStore'))` và tương tự cho `./lib/api`. Bản giả phải **bất đồng bộ** (chờ `setTimeout`) như mạng thật: component suspend bên trong `act()` đồng bộ của user-event sẽ không bao giờ render lại. Thao tác nào gây suspend ngay trong click (ví dụ nút Thử lại của ErrorBoundary) thì bọc `await act(async () => { fireEvent.click(...); await chờ })`.

## Checklist trước khi xong
- [ ] `npx vitest run`, `npm run typecheck`, `npm run lint` đều sạch
- [ ] Không có `useMemo`/`useCallback`, file component chỉ export component
- [ ] Mọi control có nhãn, lỗi có `role="alert"`, focus nhìn thấy được
- [ ] Hiển thị ổn ở bề ngang mobile (~375px)
