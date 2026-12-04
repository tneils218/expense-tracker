// Đọc + kiểm tra form đăng nhập / đăng ký. Xác thực thật do Supabase Auth (src/lib/authStore.ts).
import type { LoginInput, RegisterInput } from '../types/auth'
import { formText } from './transactionForm'

// Supabase mặc định yêu cầu tối thiểu 6; app đặt 8 cho an toàn hơn.
const MIN_PASSWORD_LENGTH = 8
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export function parseLoginForm(formData: FormData): LoginInput | string {
  const email = normalizeEmail(formText(formData, 'email'))
  // Không trim mật khẩu: khoảng trắng là ký tự hợp lệ.
  const raw = formData.get('password')
  const password = typeof raw === 'string' ? raw : ''
  if (!EMAIL.test(email)) return 'Email không hợp lệ'
  if (!password) return 'Nhập mật khẩu'
  return { email, password }
}

export function parseRegisterForm(formData: FormData): RegisterInput | string {
  const name = formText(formData, 'name')
  const login = parseLoginForm(formData)
  const confirm = formData.get('confirmPassword')
  if (!name) return 'Nhập tên hiển thị'
  if (typeof login === 'string') return login
  if (login.password.length < MIN_PASSWORD_LENGTH) return `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự`
  if (confirm !== login.password) return 'Mật khẩu nhập lại không khớp'
  return { ...login, name }
}
