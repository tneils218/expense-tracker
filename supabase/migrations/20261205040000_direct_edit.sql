-- Giao dịch và lần góp / rút sửa, xóa trực tiếp trên chính dòng đó (không sinh dòng điều chỉnh).
-- Lần tự ghi của khoản định kỳ cũng xóa được: xóa = hoãn kỳ đó (last_period đã qua kỳ đó nên app không ghi lại).
--
-- Chạy được trên DB ở mọi trạng thái trước đó:
-- - Chỉ có 20261204000000_init.sql, hoặc
-- - Đã chạy thêm các bản thử trước (immutable_contributions, transaction_adjustments, adjust_once_or_delete,
--   contribution_adjustments): các dòng điều chỉnh được gộp vào dòng gốc rồi bỏ cột adjusts_id.

-- ── Bỏ policy sửa / xóa cũ (một số tham chiếu cột adjusts_id) ───────────────
drop policy if exists "transactions: sửa của mình" on public.transactions;
drop policy if exists "transactions: xóa khi không còn nguồn" on public.transactions;
drop policy if exists "transactions: xóa giao dịch nhập tay" on public.transactions;
drop policy if exists "transactions: xóa của mình" on public.transactions;
drop policy if exists "goal_contributions: sửa của mình" on public.goal_contributions;
drop policy if exists "goal_contributions: xóa khi không còn nguồn" on public.goal_contributions;
drop policy if exists "goal_contributions: xóa lần góp nhập tay" on public.goal_contributions;
drop policy if exists "goal_contributions: xóa của mình" on public.goal_contributions;

-- ── Gộp dòng điều chỉnh (nếu có) vào dòng gốc, bỏ cột adjusts_id ─────────────
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'transactions' and column_name = 'adjusts_id') then
    -- Gốc đã điều chỉnh về 0 (hoặc thấp hơn) → coi như không có; dòng điều chỉnh xóa theo (on delete cascade)
    execute $q$
      delete from public.transactions t
      using (select adjusts_id, sum(amount) as delta from public.transactions
             where adjusts_id is not null group by adjusts_id) a
      where t.id = a.adjusts_id and t.amount + a.delta <= 0
    $q$;
    execute $q$
      update public.transactions t set amount = t.amount + a.delta
      from (select adjusts_id, sum(amount) as delta from public.transactions
            where adjusts_id is not null group by adjusts_id) a
      where t.id = a.adjusts_id
    $q$;
    execute 'delete from public.transactions where adjusts_id is not null';
    execute 'alter table public.transactions drop column adjusts_id';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'goal_contributions' and column_name = 'adjusts_id') then
    -- Lần góp / rút có dấu: gốc + điều chỉnh = 0 → bỏ; đổi dấu thì vẫn giữ (góp thành rút) vì amount <> 0 hợp lệ
    execute $q$
      delete from public.goal_contributions c
      using (select adjusts_id, sum(amount) as delta from public.goal_contributions
             where adjusts_id is not null group by adjusts_id) a
      where c.id = a.adjusts_id and c.amount + a.delta = 0
    $q$;
    execute $q$
      update public.goal_contributions c set amount = c.amount + a.delta
      from (select adjusts_id, sum(amount) as delta from public.goal_contributions
            where adjusts_id is not null group by adjusts_id) a
      where c.id = a.adjusts_id
    $q$;
    execute 'delete from public.goal_contributions where adjusts_id is not null';
    execute 'alter table public.goal_contributions drop column adjusts_id';
  end if;
end $$;

drop trigger if exists transactions_adjustment on public.transactions;
drop trigger if exists goal_contributions_adjustment on public.goal_contributions;
drop function if exists public.check_adjustment();
drop function if exists public.check_contribution_adjustment();

-- Giao dịch luôn > 0 (bỏ cột adjusts_id có thể đã kéo theo ràng buộc số tiền kiểu cũ)
alter table public.transactions drop constraint if exists transactions_amount_check;
alter table public.transactions add constraint transactions_amount_check check (amount > 0);

-- ── Quyền sửa / xóa của chính mình ───────────────────────────────────────────
grant update, delete on public.transactions, public.goal_contributions to authenticated;

create policy "transactions: sửa của mình" on public.transactions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "transactions: xóa của mình" on public.transactions
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "goal_contributions: sửa của mình" on public.goal_contributions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "goal_contributions: xóa của mình" on public.goal_contributions
  for delete to authenticated
  using (user_id = (select auth.uid()));
