-- Xóa nguồn thì xóa luôn giao dịch của nó: khoản định kỳ → các giao dịch đã tạo,
-- khoản nợ / cho vay → các lần trả / thu. (Trước đây: on delete set null, giao dịch được giữ lại.)
-- Xóa theo khóa ngoại không đi qua RLS, nên policy "xóa khi không còn nguồn" không chặn việc này.

alter table public.transactions drop constraint transactions_recurring_id_fkey;
alter table public.transactions
  add constraint transactions_recurring_id_fkey
  foreign key (recurring_id) references public.recurring (id) on delete cascade;

alter table public.transactions drop constraint transactions_debt_id_fkey;
alter table public.transactions
  add constraint transactions_debt_id_fkey
  foreign key (debt_id) references public.debts (id) on delete cascade;
