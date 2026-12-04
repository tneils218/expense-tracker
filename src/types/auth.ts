/** Thông tin người dùng mà UI được thấy — không bao giờ chứa mật khẩu/hash. */
export interface User {
  id: string
  name: string
  email: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput extends LoginInput {
  name: string
}
