-- Giao dịch chỉ ghi thêm: không sửa, không xóa từng dòng.
-- Nhập sai thì ghi một dòng "điều chỉnh" trỏ về giao dịch gốc (adjusts_id), số tiền là phần chênh lệch
-- (âm = giảm, dương = tăng). Số đúng của giao dịch = số gốc + tổng các dòng điều chỉnh; đưa về 0 = hủy.
-- Xóa nguồn (khoản nợ, khoản định kỳ) vẫn xóa theo giao dịch gốc, và giao dịch gốc xóa theo các dòng điều chỉnh.
-- Chạy SAU 20261205000000_immutable_contributions.sql.

alter table public.transactions
  add column adjusts_id uuid references public.transactions (id) on delete cascade;

create index transactions_adjusts_id_idx on public.transactions (adjusts_id);

-- Giao dịch gốc luôn > 0; dòng điều chỉnh khác 0 (có thể âm)
alter table public.transactions drop constraint transactions_amount_check;
alter table public.transactions add constraint transactions_amount_check check (
  (adjusts_id is null and amount > 0) or (adjusts_id is not null and amount <> 0)
);

-- Dòng điều chỉnh không phải lần ghi của khoản định kỳ (không chiếm chỗ chống ghi trùng)
alter table public.transactions add constraint transactions_adjustment_plain check (
  adjusts_id is null or (recurring_id is null and period is null)
);

-- Dòng điều chỉnh phải khớp giao dịch gốc: cùng người dùng, cùng loại / danh mục / nguồn / khoản nợ;
-- không điều chỉnh một dòng điều chỉnh (luôn điều chỉnh giao dịch gốc).
create or replace function public.check_adjustment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.adjusts_id is not null and not exists (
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
  return new;
end;
$$;

create trigger transactions_adjustment
  before insert on public.transactions
  for each row execute function public.check_adjustment();

-- Không sửa, không xóa từng dòng (khóa ngoại on delete cascade không đi qua RLS nên xóa nguồn vẫn chạy)
drop policy if exists "transactions: sửa của mình" on public.transactions;
drop policy if exists "transactions: xóa khi không còn nguồn" on public.transactions;
revoke update, delete on public.transactions from authenticated;
