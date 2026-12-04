-- Lịch sử góp / rút tiết kiệm chỉ ghi thêm: không sửa, không xóa từng lần.
-- Nhập sai thì app ghi thêm một lần góp / rút bù lại (giống sổ cái).
-- Xóa mục tiêu hoặc khoản định kỳ vẫn xóa theo các lần góp của nó (khóa ngoại on delete cascade không đi qua RLS).
-- Chạy SAU 20261204000000_init.sql.

drop policy if exists "goal_contributions: sửa của mình" on public.goal_contributions;
drop policy if exists "goal_contributions: xóa khi không còn nguồn" on public.goal_contributions;

-- Bỏ luôn quyền ở mức bảng: RLS không có policy đã chặn, revoke để ý định rõ ràng.
revoke update, delete on public.goal_contributions from authenticated;
