// Bản giả của src/lib/authStore.ts cho test (vi.mock) — người dùng lưu trong bộ nhớ.
import type { AuthState, SignUpResult } from '../lib/authStore'
import type { LoginInput, RegisterInput } from '../types/auth'

interface FakeUser {
  id: string
  name: string
  email: string
  password: string
}

const users = new Map<string, FakeUser>()
let state: AuthState = { status: 'signedOut' }
const listeners = new Set<() => void>()

// Giống Supabase thật: onAuthStateChange báo SAU khi signIn/signUp xong (bất đồng bộ).
// Nếu báo đồng bộ, việc đổi trang xảy ra bên trong act() của user-event; Suspense treo
// trong act đồng bộ sẽ không bao giờ được render lại → test kẹt ở "Đang tải dữ liệu…".
function setState(next: AuthState) {
  setTimeout(() => {
    state = next
    for (const notify of listeners) notify()
  }, 0)
}

export function subscribeAuth(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

export const getAuthState = (): AuthState => state

export async function signIn({ email, password }: LoginInput): Promise<string | null> {
  const user = users.get(email)
  if (!user || user.password !== password) return 'Email hoặc mật khẩu không đúng'
  setState({ status: 'signedIn', user: { id: user.id, name: user.name, email } })
  return null
}

export async function signUp({ name, email, password }: RegisterInput): Promise<SignUpResult> {
  if (users.has(email)) return { status: 'error', message: 'Email này đã có tài khoản. Hãy đăng nhập.' }
  const user = { id: crypto.randomUUID(), name, email, password }
  users.set(email, user)
  setState({ status: 'signedIn', user: { id: user.id, name, email } })
  return { status: 'signedIn' }
}

export async function signOut(): Promise<void> {
  setState({ status: 'signedOut' })
}

export function resetFakeAuth(): void {
  users.clear()
  state = { status: 'signedOut' }
}
