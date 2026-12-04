// Phiên đăng nhập Supabase dưới dạng external store cho useSyncExternalStore.
import type { Session } from '@supabase/supabase-js'
import type { LoginInput, RegisterInput, User } from '../types/auth'
import { supabase } from './supabase'

export type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; user: User }

let state: AuthState = { status: 'loading' }
const listeners = new Set<() => void>()

function toState(session: Session | null): AuthState {
  if (!session) return { status: 'signedOut' }
  const { id, email = '', user_metadata } = session.user
  const meta: unknown = user_metadata
  const name =
    typeof meta === 'object' && meta !== null && 'name' in meta && typeof meta.name === 'string' && meta.name
      ? meta.name
      : email
  return { status: 'signedIn', user: { id, email, name } }
}

// Chỉ thay object khi thực sự đổi → snapshot ổn định, không render thừa
// (TOKEN_REFRESHED chạy định kỳ với cùng người dùng).
function sameState(a: AuthState, b: AuthState): boolean {
  if (a.status !== b.status) return false
  if (a.status === 'signedIn' && b.status === 'signedIn') {
    return a.user.id === b.user.id && a.user.name === b.user.name && a.user.email === b.user.email
  }
  return true
}

// Gọi lần đầu với INITIAL_SESSION (đọc phiên đã lưu) → thoát trạng thái loading.
supabase.auth.onAuthStateChange((_event, session) => {
  const next = toState(session)
  if (sameState(state, next)) return
  state = next
  for (const notify of listeners) notify()
})

export function subscribeAuth(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

export const getAuthState = (): AuthState => state

// ── Thao tác: trả về thông báo lỗi tiếng Việt, hoặc null nếu thành công ──────

export async function signIn({ email, password }: LoginInput): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (!error) return null
  if (error.code === 'email_not_confirmed') return 'Email chưa được xác nhận. Mở thư xác nhận rồi đăng nhập lại.'
  if (error.code === 'invalid_credentials') return 'Email hoặc mật khẩu không đúng'
  return networkOrGeneric(error.message)
}

export type SignUpResult = { status: 'signedIn' } | { status: 'confirmEmail' } | { status: 'error'; message: string }

export async function signUp({ name, email, password }: RegisterInput): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name }, emailRedirectTo: window.location.origin },
  })
  if (error) {
    if (error.code === 'user_already_exists') return { status: 'error', message: 'Email này đã có tài khoản. Hãy đăng nhập.' }
    if (error.code === 'weak_password') return { status: 'error', message: 'Mật khẩu quá yếu, hãy chọn mật khẩu khác' }
    if (error.code === 'over_email_send_rate_limit')
      return { status: 'error', message: 'Đã gửi quá nhiều email xác nhận. Đợi một lúc rồi thử lại.' }
    return { status: 'error', message: networkOrGeneric(error.message) }
  }
  // Project bật "Confirm email" → chưa có phiên cho đến khi người dùng bấm link trong thư.
  return data.session ? { status: 'signedIn' } : { status: 'confirmEmail' }
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}

function networkOrGeneric(message: string): string {
  console.error(message)
  return /fetch|network/i.test(message)
    ? 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
    : 'Có lỗi xảy ra, vui lòng thử lại.'
}
