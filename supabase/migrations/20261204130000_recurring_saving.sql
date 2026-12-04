-- Khoản định kỳ tiết kiệm: mỗi tháng tự góp vào một mục tiêu (goal_contributions, không phải giao dịch).
-- App không góp vượt số còn thiếu và tự tạm dừng khi mục tiêu đã đạt.
-- Giống giao dịch định kỳ: lần góp tự động không xóa lẻ được; xóa khoản định kỳ → xóa luôn các lần góp đó.

-- ── recurring: thêm loại 'saving' trỏ tới mục tiêu ──────────────────────────
alter table public.recurring drop constraint recurring_kind_check;
alter table public.recurring add constraint recurring_kind_check check (kind in ('income', 'expense', 'saving'));

alter table public.recurring
  add column goal_id uuid references public.savings_goals (id) on delete cascade;

create index recurring_goal_id_idx on public.recurring (goal_id);

alter table public.recurring drop constraint recurring_shape;
alter table public.recurring add constraint recurring_shape check (
  (kind = 'income' and category is null and goal_id is null and (
    (source in ('salary', 'bonus', 'investment', 'other') and debt_id is null)
    or (source = 'debt' and debt_id is not null)))
  or
  (kind = 'expense' and source is null and goal_id is null and (
    (category in ('food', 'transport', 'housing', 'shopping', 'health', 'other') and debt_id is null)
    or (category = 'debt' and debt_id is not null)))
  or
  (kind = 'saving' and category is null and source is null and debt_id is null and goal_id is not null)
);

-- Mục tiêu phải của cùng người dùng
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

-- ── goal_contributions: liên kết khoản định kỳ + chống góp trùng tháng ───────
alter table public.goal_contributions
  add column recurring_id uuid references public.recurring (id) on delete cascade,
  add column period text check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add constraint goal_contributions_recurring_period_key unique (recurring_id, period);

-- check_recurring_owner chỉ dùng new.recurring_id / new.user_id → dùng lại được cho bảng này
create trigger goal_contributions_recurring_owner
  before insert or update of recurring_id, user_id on public.goal_contributions
  for each row execute function public.check_recurring_owner();

-- Lần góp tự động không xóa lẻ được (xóa khoản định kỳ thì khóa ngoại xóa theo, không qua RLS)
drop policy "goal_contributions: chủ sở hữu" on public.goal_contributions;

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
