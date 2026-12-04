-- Expense tracker: mỗi tài khoản (auth.users) có khoản nợ và giao dịch riêng.
-- Chạy một lần trong Supabase Dashboard → SQL Editor (hoặc `supabase db push`).
--
-- Danh sách danh mục / nguồn thu phải khớp với src/types/transaction.ts
-- (EXPENSE_CATEGORIES, INCOME_SOURCES). Thêm giá trị mới thì sửa cả hai nơi.

-- ── Khoản nợ ────────────────────────────────────────────────────────────────
create table public.debts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creditor    text not null check (length(trim(creditor)) > 0),
  amount      bigint not null check (amount > 0),          -- VND
  start_date  date not null,
  due_date    date,
  note        text,
  created_at  timestamptz not null default now(),
  constraint debts_due_after_start check (due_date is null or due_date >= start_date)
);

-- ── Giao dịch ───────────────────────────────────────────────────────────────
create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('income', 'expense')),
  category    text,
  source      text,
  -- Xóa khoản nợ vẫn giữ các lần đã trả (tiền đã chi thật) → chỉ bỏ liên kết.
  debt_id     uuid references public.debts (id) on delete set null,
  amount      bigint not null check (amount > 0),          -- VND
  date        date not null,
  note        text,
  created_at  timestamptz not null default now(),
  -- Giống discriminated union bên TypeScript: `kind` quyết định cột nào có giá trị.
  constraint transactions_shape check (
    (kind = 'income'
      and source in ('salary', 'bonus', 'investment', 'other')
      and category is null and debt_id is null)
    or
    (kind = 'expense'
      and category in ('food', 'transport', 'housing', 'shopping', 'health', 'debt', 'other')
      and source is null
      and (category = 'debt' or debt_id is null))
  )
);

create index debts_user_id_idx on public.debts (user_id);
create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_debt_id_idx on public.transactions (debt_id);

-- ── Phân quyền ──────────────────────────────────────────────────────────────
-- Chỉ người đã đăng nhập được gọi API; khách (anon) không có quyền gì.
grant select, insert, update, delete on public.debts, public.transactions to authenticated;

-- RLS: mỗi người chỉ thấy / sửa dòng của chính mình.
-- `(select auth.uid())` để Postgres tính một lần cho cả câu truy vấn (nhanh hơn auth.uid()).
alter table public.debts enable row level security;
alter table public.transactions enable row level security;

create policy "debts: chủ sở hữu" on public.debts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "transactions: chủ sở hữu" on public.transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Lần trả nợ chỉ được trỏ tới khoản nợ của chính mình
-- (khóa ngoại tự nó không đi qua RLS nên phải kiểm tra riêng).
create or replace function public.check_debt_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.debt_id is not null and not exists (
    select 1 from public.debts d where d.id = new.debt_id and d.user_id = new.user_id
  ) then
    raise exception 'Khoản nợ không tồn tại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger transactions_debt_owner
  before insert or update of debt_id, user_id on public.transactions
  for each row execute function public.check_debt_owner();
