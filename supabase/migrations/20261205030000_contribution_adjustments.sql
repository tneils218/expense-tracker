-- Lần góp / rút tiết kiệm sửa sai ngay trong sổ Chi tiêu, giống giao dịch:
-- - Điều chỉnh MỘT lần: ghi dòng adjusts_id trỏ về lần góp gốc, số tiền là phần chênh lệch (cùng mục tiêu, cùng ngày).
-- - Xóa hẳn lần góp / rút nhập tay (nhập nhầm); dòng điều chỉnh của nó xóa theo. Lần tự góp của khoản định kỳ không xóa.
-- Không sửa từng dòng (đã revoke update ở 20261205000000_immutable_contributions.sql).
-- Chạy SAU 20261205020000_adjust_once_or_delete.sql.

alter table public.goal_contributions
  add column adjusts_id uuid references public.goal_contributions (id) on delete cascade;

create index goal_contributions_adjusts_id_idx on public.goal_contributions (adjusts_id);

-- Dòng điều chỉnh không phải lần ghi của khoản định kỳ (không chiếm chỗ chống ghi trùng)
alter table public.goal_contributions add constraint goal_contributions_adjustment_plain check (
  adjusts_id is null or (recurring_id is null and period is null)
);

-- Dòng điều chỉnh phải khớp lần góp gốc (cùng người dùng, cùng mục tiêu, gốc không phải dòng điều chỉnh)
-- và mỗi lần góp chỉ điều chỉnh một lần.
create or replace function public.check_contribution_adjustment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.adjusts_id is null then
    return new;
  end if;
  if not exists (
    select 1 from public.goal_contributions c
    where c.id = new.adjusts_id
      and c.user_id = new.user_id
      and c.goal_id = new.goal_id
      and c.adjusts_id is null
  ) then
    raise exception 'Lần góp cần điều chỉnh không tồn tại hoặc không khớp' using errcode = '23503';
  end if;
  if exists (select 1 from public.goal_contributions a where a.adjusts_id = new.adjusts_id) then
    raise exception 'Lần góp này đã điều chỉnh, không điều chỉnh lại được' using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger goal_contributions_adjustment
  before insert on public.goal_contributions
  for each row execute function public.check_contribution_adjustment();

-- Xóa lần góp / rút nhập tay
grant delete on public.goal_contributions to authenticated;
drop policy if exists "goal_contributions: xóa lần góp nhập tay" on public.goal_contributions;
create policy "goal_contributions: xóa lần góp nhập tay" on public.goal_contributions
  for delete to authenticated
  using (user_id = (select auth.uid()) and recurring_id is null and adjusts_id is null);
