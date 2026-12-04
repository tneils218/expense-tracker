import { useActionState, useState } from 'react'
import type { Auth } from '../hooks/useAuth'
import { parseLoginForm, parseRegisterForm } from '../lib/auth'
import { colorTransition, fieldClass, focusRing } from '../lib/styles'
import { ThemeToggle } from '../components/ThemeToggle'
import { formText } from '../lib/transactionForm'

type Mode = 'login' | 'register'

// Không giữ lại mật khẩu khi lỗi — chỉ trả lại email/tên.
type FormState =
  | { status: 'idle' }
  | { status: 'error'; message: string; email: string; name: string }
  | { status: 'confirmEmail'; email: string }

interface Props {
  auth: Pick<Auth, 'login' | 'register'>
}

const buttonClass = `w-full rounded-lg bg-accent px-4 py-2.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50 ${colorTransition} ${focusRing}`

export function LoginPage({ auth }: Props) {
  const [mode, setMode] = useState<Mode>('login')
  const isLogin = mode === 'login'

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* <title> của React 19 cần đúng MỘT chuỗi con → dùng template literal, không ghép JSX */}
      <title>{`${isLogin ? 'Đăng nhập' : 'Tạo tài khoản'} · Quản lý chi tiêu`}</title>

      {/* Khối thương hiệu: chỉ hiện trên màn rộng */}
      <section aria-hidden="true" className="relative hidden overflow-hidden bg-accent p-12 text-on-accent lg:flex lg:flex-col lg:justify-between">
        <span className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-md bg-surface text-accent">₫</span>
          Quản lý chi tiêu
        </span>
        <div className="max-w-md space-y-4">
          <p className="text-4xl leading-tight font-semibold tracking-tight">Biết tiền đi đâu. Trả nợ đúng hạn.</p>
          <p className="text-lg text-on-accent/80">
            Ghi từng khoản thu chi, xem mỗi ngày còn tiêu được bao nhiêu, và theo dõi từng khoản nợ cho tới khi trả xong.
          </p>
        </div>
        {/* Ký hiệu ₫ lớn mờ làm điểm nhấn, không mang nội dung */}
        <span className="pointer-events-none absolute -right-10 -bottom-24 text-[22rem] leading-none font-bold text-on-accent/[0.06] select-none">
          ₫
        </span>
      </section>

      <div className="relative flex items-center justify-center p-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm space-y-6">
          <div>
            <span className="mb-6 flex items-center gap-2 font-semibold lg:hidden">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-accent text-on-accent">
                ₫
              </span>
              Quản lý chi tiêu
            </span>
            <h1 className="text-2xl font-bold">{isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}</h1>
            <p className="mt-1 text-gray-600">
              {isLogin ? 'Chào mừng trở lại.' : 'Mỗi tài khoản có sổ thu chi và khoản nợ riêng.'}
            </p>
          </div>

          {/* key theo mode → đổi form là mount lại, state lỗi cũ không dính sang */}
          {isLogin ? <LoginForm key="login" login={auth.login} /> : <RegisterForm key="register" register={auth.register} />}

          <p className="text-sm text-gray-600">
            {isLogin ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
            <button
              type="button"
              onClick={() => setMode(isLogin ? 'register' : 'login')}
              className={`rounded font-medium text-accent hover:underline ${focusRing}`}
            >
              {isLogin ? 'Tạo tài khoản' : 'Đăng nhập'}
            </button>
          </p>
        </div>
      </div>
    </main>
  )
}

function ErrorMessage({ state }: { state: FormState }) {
  if (state.status !== 'error') return null
  return (
    <p role="alert" className="text-sm text-expense">
      {state.message}
    </p>
  )
}

function LoginForm({ login }: { login: Auth['login'] }) {
  const [state, action, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const input = parseLoginForm(formData)
    const error = typeof input === 'string' ? input : await login(input)
    return error ? { status: 'error', message: error, email: formText(formData, 'email'), name: '' } : { status: 'idle' }
  }, { status: 'idle' })
  const email = state.status === 'error' ? state.email : ''

  return (
    <form action={action} className="space-y-3" noValidate>
      <label className="block">
        <span className="text-sm text-gray-600">Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={email} className={fieldClass} />
      </label>
      <label className="block">
        <span className="text-sm text-gray-600">Mật khẩu</span>
        <input name="password" type="password" autoComplete="current-password" className={fieldClass} />
      </label>
      <ErrorMessage state={state} />
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
    </form>
  )
}

function RegisterForm({ register }: { register: Auth['register'] }) {
  const [state, action, isPending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const input = parseRegisterForm(formData)
    const email = formText(formData, 'email')
    const name = formText(formData, 'name')
    if (typeof input === 'string') return { status: 'error', message: input, email, name }
    const result = await register(input)
    if (result.status === 'error') return { status: 'error', message: result.message, email, name }
    // signedIn: App tự chuyển sang trang chính khi phiên thay đổi.
    return result.status === 'confirmEmail' ? { status: 'confirmEmail', email: input.email } : { status: 'idle' }
  }, { status: 'idle' })
  const prev = state.status === 'error' ? state : null

  if (state.status === 'confirmEmail') {
    return (
      <p role="status" className="rounded border border-gray-200 bg-gray-50 p-3 text-sm">
        Đã gửi email xác nhận tới <strong>{state.email}</strong>. Mở thư, bấm vào liên kết, rồi quay lại đăng nhập.
      </p>
    )
  }

  return (
    <form action={action} className="space-y-3" noValidate>
      <label className="block">
        <span className="text-sm text-gray-600">Tên hiển thị</span>
        <input name="name" autoComplete="name" defaultValue={prev?.name ?? ''} className={fieldClass} />
      </label>
      <label className="block">
        <span className="text-sm text-gray-600">Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={prev?.email ?? ''} className={fieldClass} />
      </label>
      <label className="block">
        <span className="text-sm text-gray-600">Mật khẩu (ít nhất 8 ký tự)</span>
        <input name="password" type="password" autoComplete="new-password" className={fieldClass} />
      </label>
      <label className="block">
        <span className="text-sm text-gray-600">Nhập lại mật khẩu</span>
        <input name="confirmPassword" type="password" autoComplete="new-password" className={fieldClass} />
      </label>
      <ErrorMessage state={state} />
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? 'Đang tạo…' : 'Tạo tài khoản'}
      </button>
    </form>
  )
}
