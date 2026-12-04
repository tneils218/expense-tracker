// Dọn dữ liệu từ thời app chỉ lưu localStorage (trước khi có Supabase).
// Dữ liệu giờ nằm trên server → các key cũ không còn dùng, xóa để không nằm lại trên máy.

// 'transactions' / 'debts' (trước khi có đăng nhập), 'transactions:<id>' / 'debts:<id>' (đăng nhập cục bộ),
// 'accounts' / 'session' (tài khoản cục bộ).
function isLegacyKey(key: string): boolean {
  return (
    key === 'accounts' ||
    key === 'session' ||
    ['transactions', 'debts'].some((base) => key === base || key.startsWith(`${base}:`))
  )
}

export function removeLegacyLocalData(): void {
  // Gom key trước rồi mới xóa: xóa trong lúc duyệt làm lệch chỉ số localStorage.key(i).
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key !== null && isLegacyKey(key)) keys.push(key)
  }
  for (const key of keys) localStorage.removeItem(key)
}
