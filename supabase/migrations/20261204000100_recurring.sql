-- Khoản định kỳ: thu/chi lặp lại hằng tháng (lương, tiền nhà, internet…).
-- Chạy SAU 20261204000000_init.sql, một lần, trong Supabase Dashboard → SQL Editor.
--
-- Cách hoạt động: mỗi lần mở app, app tạo giao dịch cho các tháng đã đến hạn mà chưa tạo,
-- rồi ghi tháng đó vào `last_period`. Ràng buộc unique (recurring_id, period) ở bảng
-- transactions bảo đảm dù mở app ở 2 tab cùng lúc cũng không sinh trùng.

create table public.recurring (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  kind          text not null check (kind in ('income', 'expense')),
  category      text,
  source        text,
  amount        bigint not null check (amount > 0),              -- VND
  day_of_month  smallint not null check (day_of_month between 1 and 31),
  start_month   text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Tháng gần nhất đã tạo giao dịch ('yyyy-mm'); null = chưa tạo lần nào.
  last_period   text check (last_period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  active        boolean not null default true,
  note          text,
  created_at    timestamptz not null default now(),
  -- Giống bảng transactions, nhưng không có 'debt' (trả nợ đi qua trang Nợ).
  constraint recurring_shape check (
    (kind = 'income'
      and source in ('salary', 'bonus', 'investment', 'other') and category is null)
    or
    (kind = 'expense'
      and category in ('food', 'transport', 'housing', 'shopping', 'health', 'other') and source is null)
  )
);

create index recurring_user_id_idx on public.recurring (user_id);

grant select, insert, update, delete on public.recurring to authenticated;
alter table public.recurring enable row level security;

create policy "recurring: chủ sở hữu" on public.recurring
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ── Liên kết giao dịch ↔ khoản định kỳ ─────────────────────────────────────
-- Xóa khoản định kỳ vẫn giữ các giao dịch đã tạo (tiền đã thu/chi thật).
alter table public.transactions
  add column recurring_id uuid references public.recurring (id) on delete set null,
  add column period text check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add constraint transactions_recurring_period_key unique (recurring_id, period);

-- Giao dịch chỉ được trỏ tới khoản định kỳ của chính mình (khóa ngoại không đi qua RLS).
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
