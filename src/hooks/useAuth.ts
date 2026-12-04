import { useSyncExternalStore } from 'react'
import { getAuthState, signIn, signOut, signUp, subscribeAuth, type AuthState, type SignUpResult } from '../lib/authStore'
import type { LoginInput, RegisterInput } from '../types/auth'

export interface Auth {
  state: AuthState
  /** Trả về thông báo lỗi, hoặc null nếu thành công */
  login: (input: LoginInput) => Promise<string | null>
  register: (input: RegisterInput) => Promise<SignUpResult>
  logout: () => Promise<void>
}

// Ranh giới xác thực: component chỉ biết interface Auth, không biết Supabase.
export function useAuth(): Auth {
  const state = useSyncExternalStore(subscribeAuth, getAuthState)
  return { state, login: signIn, register: signUp, logout: signOut }
}
