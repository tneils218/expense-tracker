import { removeLegacyLocalData } from './localData'

describe('removeLegacyLocalData', () => {
  it('xóa mọi key của bản lưu localStorage cũ, giữ key khác (kể cả phiên Supabase)', () => {
    for (const key of ['transactions', 'debts', 'transactions:u1', 'debts:u1', 'accounts', 'session']) {
      localStorage.setItem(key, '[]')
    }
    localStorage.setItem('sb-abc-auth-token', 'phiên Supabase')
    localStorage.setItem('transactionsX', 'không phải key cũ')

    removeLegacyLocalData()

    expect(Object.keys(localStorage).toSorted()).toEqual(['sb-abc-auth-token', 'transactionsX'])
  })
})
