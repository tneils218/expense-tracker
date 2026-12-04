-- Expense tracker: toàn bộ schema trong một file (gộp các migration trước đây).
-- Tạo DB mới: Supabase Dashboard → SQL Editor → dán cả file → Run (hoặc `npm run db:push`).
--
-- Danh sách danh mục / nguồn thu phải khớp với src/types/transaction.ts
-- (EXPENSE_CATEGORIES, INCOME_SOURCES). Thêm giá trị mới thì sửa cả hai nơi.
--
-- Mọi bảng: user_id mặc định auth.uid(), RLS chỉ cho thấy / sửa dòng của chính mình.
-- `(select auth.uid())` để Postgres tính một lần cho cả câu truy vấn (nhanh hơn auth.uid()).
-- Khóa ngoại không đi qua RLS → trigger check_*_owner kiểm tra dòng được trỏ tới là của cùng người dùng.

-- ── Tạo lại từ đầu (XÓA HẾT DỮ LIỆU) ────────────────────────────────────────
-- DB đã có bảng mà muốn tạo lại: bỏ comment khối dưới, chạy cả file một lần, rồi comment lại.
-- drop table if exists public.goal_contributions, public.transactions, public.budgets,
--   public.recurring, public.savings_goals, public.debts cascade;
-- drop function if exists public.check_debt_owner(), public.check_recurring_owner(),
--   public.check_goal_owner(), public.check_recurring_debt_owner(), public.check_recurring_goal_owner();


-- ═══ Bảng ═══════════════════════════════════════════════════════════════════

-- ── Khoản nợ / cho vay ──────────────────────────────────────────────────────
-- 'owe'  = mình nợ người khác (trả nợ = khoản chi category 'debt')
-- 'lent' = người khác nợ mình (thu nợ = khoản thu source 'debt')
create table public.debts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction   text not null default 'owe' check (direction in ('owe', 'lent')),
  creditor    text not null check (length(trim(creditor)) > 0),
  amount      bigint not null check (amount > 0),          -- VND
  start_date  date not null,
  due_date    date,
  note        text,
  created_at  timestamptz not null default now(),
  constraint debts_due_after_start check (due_date is null or due_date >= start_date)
);

-- ── Mục tiêu tiết kiệm ──────────────────────────────────────────────────────
create table public.savings_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  target      bigint not null check (target > 0),          -- VND
  deadline    date,
  note        text,
  created_at  timestamptz not null default now()
);

-- ── Khoản định kỳ ───────────────────────────────────────────────────────────
-- Mỗi lần mở app, app tạo giao dịch (thu / chi / trả nợ / thu nợ) hoặc lần góp (tiết kiệm) cho các
-- tháng đã đến hạn mà chưa tạo, rồi ghi tháng đó vào `last_period`. Ràng buộc unique
-- (recurring_id, period) ở transactions / goal_contributions chặn ghi trùng kể cả khi mở 2 tab.
-- Trả nợ / thu nợ / tiết kiệm: app không ghi vượt số còn lại, đủ thì tự tạm dừng.
-- Xóa khoản nợ / mục tiêu → xóa luôn khoản định kỳ gắn với nó.
create table public.recurring (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  kind          text not null check (kind in ('income', 'expense', 'saving')),
  category      text,
  source        text,
  debt_id       uuid references public.debts (id) on delete cascade,
  goal_id       uuid references public.savings_goals (id) on delete cascade,
  amount        bigint not null check (amount > 0),              -- VND
  day_of_month  smallint not null check (day_of_month between 1 and 31),
  start_month   text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Tháng gần nhất đã tạo giao dịch ('yyyy-mm'); null = chưa tạo lần nào.
  last_period   text check (last_period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  active        boolean not null default true,
  note          text,
  created_at    timestamptz not null default now(),
  -- Giống discriminated union bên TypeScript: `kind` quyết định cột nào có giá trị.
  constraint recurring_shape check (
    (kind = 'income' and category is null and goal_id is null and (
      (source in ('salary', 'bonus', 'investment', 'other') and debt_id is null)
      or (source = 'debt' and debt_id is not null)))
    or
    (kind = 'expense' and source is null and goal_id is null and (
      (category in ('food', 'transport', 'housing', 'shopping', 'health', 'other') and debt_id is null)
      or (category = 'debt' and debt_id is not null)))
    or
    (kind = 'saving' and category is null and source is null and debt_id is null and goal_id is not null)
  )
);

-- ── Giao dịch ───────────────────────────────────────────────────────────────
-- Xóa nguồn (khoản nợ, khoản định kỳ) → xóa luôn các giao dịch sinh từ nó.
create table public.transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('income', 'expense')),
  category      text,
  source        text,
  debt_id       uuid references public.debts (id) on delete cascade,
  recurring_id  uuid references public.recurring (id) on delete cascade,
  period        text check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount        bigint not null check (amount > 0),          -- VND
  date          date not null,
  note          text,
  created_at    timestamptz not null default now(),
  constraint transactions_recurring_period_key unique (recurring_id, period),
  constraint transactions_shape check (
    (kind = 'income'
      and source in ('salary', 'bonus', 'investment', 'debt', 'other')
      and category is null
      and (source = 'debt' or debt_id is null))
    or
    (kind = 'expense'
      and category in ('food', 'transport', 'housing', 'shopping', 'health', 'debt', 'other')
      and source is null
      and (category = 'debt' or debt_id is null))
  )
);

-- ── Lần góp / rút của mục tiêu ──────────────────────────────────────────────
-- amount > 0 = góp, < 0 = rút. Không phải giao dịch thu chi. Xóa mục tiêu / khoản định kỳ → xóa theo.
create table public.goal_contributions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id       uuid not null references public.savings_goals (id) on delete cascade,
  recurring_id  uuid references public.recurring (id) on delete cascade,
  period        text check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount        bigint not null check (amount <> 0),
  date          date not null,
  note          text,
  created_at    timestamptz not null default now(),
  constraint goal_contributions_recurring_period_key unique (recurring_id, period)
);

-- ── Ngân sách ───────────────────────────────────────────────────────────────
-- Hạn mức chi hằng tháng cho từng danh mục (áp dụng cho mọi tháng).
create table public.budgets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Danh mục chi thường; không có 'debt' (trả nợ theo lịch của khoản nợ, không đặt hạn mức)
  category    text not null check (category in ('food', 'transport', 'housing', 'shopping', 'health', 'other')),
  amount      bigint not null check (amount > 0),          -- VND mỗi tháng
  created_at  timestamptz not null default now(),
  -- Mỗi danh mục một hạn mức → app lưu bằng upsert theo (user_id, category)
  constraint budgets_user_category_key unique (user_id, category)
);

create index debts_user_id_idx on public.debts (user_id);
create index savings_goals_user_id_idx on public.savings_goals (user_id);
create index recurring_user_id_idx on public.recurring (user_id);
create index recurring_debt_id_idx on public.recurring (debt_id);
create index recurring_goal_id_idx on public.recurring (goal_id);
create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_debt_id_idx on public.transactions (debt_id);
create index goal_contributions_goal_id_idx on public.goal_contributions (goal_id);


-- ═══ Phân quyền ═════════════════════════════════════════════════════════════
-- Chỉ người đã đăng nhập được gọi API; khách (anon) không có quyền gì.
grant select, insert, update, delete on
  public.debts, public.savings_goals, public.recurring, public.transactions,
  public.goal_contributions, public.budgets
to authenticated;

alter table public.debts enable row level security;
alter table public.savings_goals enable row level security;
alter table public.recurring enable row level security;
alter table public.transactions enable row level security;
alter table public.goal_contributions enable row level security;
alter table public.budgets enable row level security;

create policy "debts: chủ sở hữu" on public.debts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "savings_goals: chủ sở hữu" on public.savings_goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "recurring: chủ sở hữu" on public.recurring
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "budgets: chủ sở hữu" on public.budgets
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Giao dịch / lần góp còn nguồn (khoản định kỳ, khoản nợ) không xóa lẻ được.
-- Xóa nguồn thì khóa ngoại xóa theo — hành động của khóa ngoại không đi qua RLS nên không bị chặn.
create policy "transactions: đọc của mình" on public.transactions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "transactions: thêm của mình" on public.transactions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "transactions: sửa của mình" on public.transactions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "transactions: xóa khi không còn nguồn" on public.transactions
  for delete to authenticated
  using (user_id = (select auth.uid()) and recurring_id is null and debt_id is null);

create policy "goal_contributions: đọc của mình" on public.goal_contributions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "goal_contributions: thêm của mình" on public.goal_contributions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "goal_contributions: sửa của mình" on public.goal_contributions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "goal_contributions: xóa khi không còn nguồn" on public.goal_contributions
  for delete to authenticated
  using (user_id = (select auth.uid()) and recurring_id is null);


-- ═══ Kiểm tra chủ sở hữu khi trỏ tới dòng khác ══════════════════════════════

-- Giao dịch trả / thu nợ: khoản nợ của chính mình VÀ đúng chiều (chi → 'owe', thu → 'lent').
create or replace function public.check_debt_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.debt_id is not null and not exists (
    select 1 from public.debts d
    where d.id = new.debt_id
      and d.user_id = new.user_id
      and d.direction = case when new.kind = 'income' then 'lent' else 'owe' end
  ) then
    raise exception 'Khoản nợ không tồn tại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger transactions_debt_owner
  before insert or update of debt_id, user_id, kind on public.transactions
  for each row execute function public.check_debt_owner();

-- Giao dịch / lần góp sinh từ khoản định kỳ của chính mình (chỉ dùng new.recurring_id / new.user_id
-- nên dùng chung cho cả hai bảng).
create or replace function public.check_recurring_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.recurring_id is not null and not exists (
    select 1 from public.recurring r where r.id = new.recurring_id and r.user_id = new.user_id
  ) then
    raise exception 'Khoản định kỳ không tồn tại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger transactions_recurring_owner
  before insert or update of recurring_id, user_id on public.transactions
  for each row execute function public.check_recurring_owner();

create trigger goal_contributions_recurring_owner
  before insert or update of recurring_id, user_id on public.goal_contributions
  for each row execute function public.check_recurring_owner();

-- Lần góp chỉ được trỏ tới mục tiêu của chính mình.
create or replace function public.check_goal_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (
    select 1 from public.savings_goals g where g.id = new.goal_id and g.user_id = new.user_id
  ) then
    raise exception 'Mục tiêu không tồn tại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger goal_contributions_goal_owner
  before insert or update of goal_id, user_id on public.goal_contributions
  for each row execute function public.check_goal_owner();

-- Khoản định kỳ trả / thu nợ: khoản nợ của cùng người dùng và đúng chiều.
create or replace function public.check_recurring_debt_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.debt_id is not null and not exists (
    select 1 from public.debts d
    where d.id = new.debt_id
      and d.user_id = new.user_id
      and d.direction = case when new.kind = 'income' then 'lent' else 'owe' end
  ) then
    raise exception 'Khoản nợ không tồn tại hoặc không đúng loại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger recurring_debt_owner
  before insert or update of debt_id, user_id, kind on public.recurring
  for each row execute function public.check_recurring_debt_owner();

-- Khoản định kỳ tiết kiệm: mục tiêu của cùng người dùng.
create or replace function public.check_recurring_goal_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.goal_id is not null and not exists (
    select 1 from public.savings_goals g where g.id = new.goal_id and g.user_id = new.user_id
  ) then
    raise exception 'Mục tiêu không tồn tại' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger recurring_goal_owner
  before insert or update of goal_id, user_id on public.recurring
  for each row execute function public.check_recurring_goal_owner();
