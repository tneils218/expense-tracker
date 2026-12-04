-- 1) Người khác nợ mình: khoản nợ có chiều (mình nợ / cho vay), thu nợ là một khoản thu.
-- 2) Mục tiêu tiết kiệm: mục tiêu + các lần góp / rút (không phải giao dịch thu chi).
-- Chạy SAU các migration trước. SQL Editor: dán cả file rồi Run.

-- ── 1. Cho vay ──────────────────────────────────────────────────────────────
-- 'owe'  = mình nợ người khác (trả nợ = khoản chi category 'debt')
-- 'lent' = người khác nợ mình (thu nợ = khoản thu source 'debt')
alter table public.debts
  add column direction text not null default 'owe' check (direction in ('owe', 'lent'));

-- Khoản thu được phép có source 'debt' kèm debt_id (giống khoản chi 'debt').
alter table public.transactions drop constraint transactions_shape;
alter table public.transactions add constraint transactions_shape check (
  (kind = 'income'
    and source in ('salary', 'bonus', 'investment', 'debt', 'other')
    and category is null
    and (source = 'debt' or debt_id is null))
  or
  (kind = 'expense'
    and category in ('food', 'transport', 'housing', 'shopping', 'health', 'debt', 'other')
    and source is null
    and (category = 'debt' or debt_id is null))
);

-- Khoản nợ phải của chính mình VÀ đúng chiều: trả nợ → khoản 'owe', thu nợ → khoản 'lent'.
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

-- Trigger cũ chỉ chạy khi đổi debt_id/user_id → thêm kind (đổi thu/chi cũng phải kiểm tra lại).
drop trigger transactions_debt_owner on public.transactions;
create trigger transactions_debt_owner
  before insert or update of debt_id, user_id, kind on public.transactions
  for each row execute function public.check_debt_owner();

-- ── 2. Mục tiêu tiết kiệm ───────────────────────────────────────────────────
create table public.savings_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  target      bigint not null check (target > 0),          -- VND
  deadline    date,
  note        text,
  created_at  timestamptz not null default now()
);

-- Mỗi lần góp (amount > 0) hoặc rút (amount < 0). Xóa mục tiêu thì xóa luôn lịch sử góp.
create table public.goal_contributions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id     uuid not null references public.savings_goals (id) on delete cascade,
  amount      bigint not null check (amount <> 0),
  date        date not null,
  note        text,
  created_at  timestamptz not null default now()
);

create index savings_goals_user_id_idx on public.savings_goals (user_id);
create index goal_contributions_goal_id_idx on public.goal_contributions (goal_id);

grant select, insert, update, delete on public.savings_goals, public.goal_contributions to authenticated;
alter table public.savings_goals enable row level security;
alter table public.goal_contributions enable row level security;

create policy "savings_goals: chủ sở hữu" on public.savings_goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "goal_contributions: chủ sở hữu" on public.goal_contributions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Lần góp chỉ được trỏ tới mục tiêu của chính mình (khóa ngoại không đi qua RLS).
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
