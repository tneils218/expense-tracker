import { parseLoginForm, parseRegisterForm } from './auth'

const form = (entries: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe('parse form đăng nhập / đăng ký', () => {
  it('chuẩn hóa email, giữ nguyên mật khẩu', () => {
    expect(parseLoginForm(form({ email: ' An@VD.vn ', password: ' a b ' }))).toEqual({ email: 'an@vd.vn', password: ' a b ' })
    expect(parseLoginForm(form({ email: 'khong-phai-email', password: 'x' }))).toBe('Email không hợp lệ')
  })

  it('validate đăng ký', () => {
    const base = { name: 'An', email: 'an@vd.vn', password: 'matkhau123', confirmPassword: 'matkhau123' }
    expect(parseRegisterForm(form(base))).toEqual({ name: 'An', email: 'an@vd.vn', password: 'matkhau123' })
    expect(parseRegisterForm(form({ ...base, password: 'ngan', confirmPassword: 'ngan' }))).toMatch(/ít nhất 8/)
    expect(parseRegisterForm(form({ ...base, confirmPassword: 'khac12345' }))).toMatch(/không khớp/)
  })
})
