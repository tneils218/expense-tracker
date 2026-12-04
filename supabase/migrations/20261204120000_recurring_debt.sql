-- Khoản định kỳ trả nợ / thu nợ: mỗi tháng tự tạo một lần trả (khoản chi 'debt') hoặc
-- một lần thu (khoản thu 'debt') cho khoản nợ được liên kết. App không ghi vượt số còn lại
-- và tự tạm dừng khoản định kỳ khi khoản nợ đã trả / thu đủ.
-- Xóa khoản nợ → xóa luôn khoản định kỳ của nó (giao dịch đã bị xóa theo khoản nợ).

alter table public.recurring
  add column debt_id uuid references public.debts (id) on delete cascade;

create index recurring_debt_id_idx on public.recurring (debt_id);

alter table public.recurring drop constraint recurring_shape;
alter table public.recurring add constraint recurring_shape check (
  (kind = 'income' and category is null and (
    (source in ('salary', 'bonus', 'investment', 'other') and debt_id is null)
    or (source = 'debt' and debt_id is not null)))
  or
  (kind = 'expense' and source is null and (
    (category in ('food', 'transport', 'housing', 'shopping', 'health', 'other') and debt_id is null)
    or (category = 'debt' and debt_id is not null)))
);

-- Khoản nợ phải của cùng người dùng và đúng chiều: chi → mình nợ ('owe'), thu → cho vay ('lent')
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
