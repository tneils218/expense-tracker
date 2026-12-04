-- Giao dịch nhập tay nhập sai: điều chỉnh MỘT lần (ghi dòng chênh lệch), hoặc xóa hẳn (nhập nhầm cả giao dịch).
-- - Đã có dòng điều chỉnh thì không nhận dòng thứ hai.
-- - Xóa được giao dịch gốc nhập tay (không phải lần tự ghi của khoản định kỳ, không phải dòng điều chỉnh);
--   các dòng điều chỉnh của nó xóa theo (on delete cascade).
-- Lần tự ghi của khoản định kỳ: không xóa; hoãn (dòng hoàn lại) rồi bỏ hoãn (dòng ghi lại) không giới hạn.
-- Chạy SAU 20261205010000_transaction_adjustments.sql.

create or replace function public.check_adjustment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.adjusts_id is null then
    return new;
  end if;
  -- Dòng điều chỉnh phải khớp giao dịch gốc: cùng người dùng, cùng loại / danh mục / nguồn / khoản nợ;
  -- không điều chỉnh một dòng điều chỉnh (luôn điều chỉnh giao dịch gốc).
  if not exists (
    select 1 from public.transactions t
    where t.id = new.adjusts_id
      and t.user_id = new.user_id
      and t.adjusts_id is null
      and t.kind = new.kind
      and t.category is not distinct from new.category
      and t.source is not distinct from new.source
      and t.debt_id is not distinct from new.debt_id
  ) then
    raise exception 'Giao dịch cần điều chỉnh không tồn tại hoặc không khớp' using errcode = '23503';
  end if;
  -- Giao dịch nhập tay đã điều chỉnh rồi thì không điều chỉnh lại
  if exists (select 1 from public.transactions t where t.id = new.adjusts_id and t.recurring_id is null)
     and exists (select 1 from public.transactions a where a.adjusts_id = new.adjusts_id) then
    raise exception 'Giao dịch này đã điều chỉnh, không điều chỉnh lại được' using errcode = '23505';
  end if;
  return new;
end;
$$;

-- Xóa giao dịch nhập tay
grant delete on public.transactions to authenticated;
drop policy if exists "transactions: xóa giao dịch nhập tay" on public.transactions;
create policy "transactions: xóa giao dịch nhập tay" on public.transactions
  for delete to authenticated
  using (user_id = (select auth.uid()) and recurring_id is null and adjusts_id is null);
