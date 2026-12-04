import { matchRoute } from './routes'

describe('matchRoute', () => {
  it('khớp route, bỏ "/" cuối, đường dẫn lạ → null', () => {
    expect(matchRoute('/')).toBe('dashboard')
    expect(matchRoute('/chi-tieu')).toBe('expenses')
    expect(matchRoute('/lich-su')).toBe('history')
    expect(matchRoute('/no/')).toBe('debts')
    expect(matchRoute('/khong-co')).toBeNull()
  })
})
