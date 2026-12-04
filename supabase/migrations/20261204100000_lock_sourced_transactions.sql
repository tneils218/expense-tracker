-- Giao dịch còn nguồn (khoản định kỳ, khoản nợ / cho vay) không được xóa.
-- Khi nguồn bị xóa, khóa ngoại "on delete set null" đặt recurring_id / debt_id = null
-- (hành động của khóa ngoại không đi qua RLS) → giao dịch xóa được như bình thường.

drop policy "transactions: chủ sở hữu" on public.transactions;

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
