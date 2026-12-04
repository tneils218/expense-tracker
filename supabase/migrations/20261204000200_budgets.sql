-- Ngân sách: hạn mức chi hằng tháng cho từng danh mục (áp dụng cho mọi tháng).
-- Chạy SAU các migration trước, một lần, trong Supabase Dashboard → SQL Editor.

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

grant select, insert, update, delete on public.budgets to authenticated;
alter table public.budgets enable row level security;

create policy "budgets: chủ sở hữu" on public.budgets
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
