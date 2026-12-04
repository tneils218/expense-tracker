import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { addMonths } from './lib/dashboard'
import { toMonthKey, todayISO } from './lib/format'
import { fakeFailures, resetFakeApi } from './test/fakeApi'
import { resetFakeAuth } from './test/fakeAuthStore'

// Thay Supabase bằng backend giả trong bộ nhớ (cùng chữ ký hàm).
vi.mock('./lib/authStore', () => import('./test/fakeAuthStore'))
vi.mock('./lib/api', () => import('./test/fakeApi'))

type User = ReturnType<typeof userEvent.setup>

beforeEach(() => {
  resetFakeAuth()
  resetFakeApi()
})

async function register(user: User, name: string, email: string) {
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  await user.type(screen.getByLabelText('Tên hiển thị'), name)
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Mật khẩu (ít nhất 8 ký tự)'), 'matkhau123')
  await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'matkhau123')
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  // Chờ vào app (không chờ "Tổng quan": URL được giữ nên có thể đang ở trang khác)
  await screen.findByRole('button', { name: 'Đăng xuất' })
}

async function login(user: User, email: string) {
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Mật khẩu'), 'matkhau123')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  await screen.findByRole('button', { name: 'Đăng xuất' })
}

async function logout(user: User) {
  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  await screen.findByRole('heading', { name: 'Đăng nhập' })
}

async function addExpense(user: User, amount: string) {
  await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
  await user.type(screen.getByLabelText('Số tiền'), amount)
  await user.click(screen.getByRole('button', { name: 'Thêm khoản chi' }))
}

describe('<App />', () => {
  it('đăng ký → Tổng quan → chuyển trang → đăng xuất', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
    expect(document.title).toBe('Đăng nhập · Quản lý chi tiêu')

    await register(user, 'An', 'an@vd.vn')
    expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    expect(screen.getByRole('heading', { name: 'Nợ', level: 1 })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/no')
    expect(document.title).toBe('Nợ · Quản lý chi tiêu')

    await logout(user)
  })

  it('đăng nhập sai mật khẩu thì báo lỗi, đúng thì vào được', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    await logout(user)

    await user.type(screen.getByLabelText('Email'), 'an@vd.vn')
    await user.type(screen.getByLabelText('Mật khẩu'), 'sai-mat-khau')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng')
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('') // không giữ lại mật khẩu sai

    // React reset form bằng form.reset(); user-event không thấy và vẫn nhớ giá trị cũ → clear() trước.
    await user.clear(screen.getByLabelText('Email'))
    await user.clear(screen.getByLabelText('Mật khẩu'))
    await login(user, 'an@vd.vn')
  })

  it('mỗi tài khoản chỉ thấy dữ liệu của mình', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    await addExpense(user, '150000')
    expect(await screen.findByRole('region', { name: 'Hôm nay' })).toHaveTextContent(/Ăn uống.*−150\.000/)
    await logout(user)

    await register(user, 'Bình', 'binh@vd.vn')
    // URL vẫn là /chi-tieu từ phiên của An → Bình vào thẳng trang Chi tiêu
    expect(await screen.findByText(/Chưa có giao dịch nào/)).toBeInTheDocument()
    await logout(user)

    await login(user, 'an@vd.vn')
    expect(await screen.findByRole('region', { name: 'Hôm nay' })).toHaveTextContent(/Ăn uống.*−150\.000/)
  })

  it('người khác nợ mình: thêm khoản cho vay, thu một phần, ghi thành khoản thu', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    await user.click(screen.getByRole('button', { name: 'Người khác nợ mình' }))
    expect(window.location.search).toBe('?loai=cho-vay')
    expect(screen.getByRole('button', { name: 'Người khác nợ mình' })).toHaveAttribute('aria-pressed', 'true')

    await user.type(screen.getByLabelText('Ai nợ mình'), 'Hùng')
    await user.type(screen.getByLabelText('Số tiền cho vay (VND)'), '2000000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản cho vay' }))
    expect(await screen.findByRole('heading', { name: 'Hùng' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Số tiền thu từ Hùng'), '500000')
    await user.click(screen.getByRole('button', { name: 'Thu' }))
    const overview = await screen.findByRole('region', { name: 'Tổng quan người khác nợ mình' })
    await within(overview).findByText('1.500.000 ₫', { normalizer: (t) => t.replace(/\s/g, ' ') })

    // Tab "Mình nợ" không lẫn khoản cho vay
    await user.click(screen.getByRole('button', { name: 'Mình nợ' }))
    expect(screen.queryByRole('heading', { name: 'Hùng' })).not.toBeInTheDocument()

    // Lần thu là khoản thu "Thu nợ Hùng"
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(await screen.findByText('Thu nợ Hùng')).toBeInTheDocument()
  })

  it('mục tiêu tiết kiệm: thêm, góp, rút, xóa', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    expect(window.location.pathname).toBe('/tiet-kiem')
    expect(screen.getByRole('heading', { name: 'Mục tiêu tiết kiệm', level: 1 })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Tên mục tiêu'), 'Laptop')
    await user.type(screen.getByLabelText('Số tiền cần có (VND)'), '20000000')
    await user.click(screen.getByRole('button', { name: 'Thêm mục tiêu' }))
    expect(await screen.findByRole('heading', { name: 'Laptop' })).toBeInTheDocument()

    const amount = () => screen.getByLabelText('Số tiền góp hoặc rút cho Laptop')
    await user.type(amount(), '5000000')
    await user.click(screen.getByRole('button', { name: 'Góp' }))
    await screen.findByText('Lịch sử góp và rút (1)')
    // React reset form bằng form.reset(); user-event vẫn nhớ giá trị cũ → clear() trước
    await user.clear(amount())
    await user.type(amount(), '1000000')
    await user.click(screen.getByRole('button', { name: 'Rút' }))
    await screen.findByText('Lịch sử góp và rút (2)')

    const overview = screen.getByRole('region', { name: 'Tổng quan tiết kiệm' })
    expect(within(overview).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20') // 4tr / 20tr

    // Trang Chi tiêu: lần góp / rút hiện trong danh sách, trừ vào số dư nhưng không tính là chi
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(await screen.findByText('Góp vào Laptop')).toBeInTheDocument()
    expect(screen.getByText('Rút từ Laptop')).toBeInTheDocument()
    expect(screen.getByText('Tổng chi').nextElementSibling).toHaveTextContent('−0 ₫')
    expect(screen.getByText('Để dành').nextElementSibling).toHaveTextContent('−4.000.000 ₫')
    expect(screen.getByText('Số dư').nextElementSibling).toHaveTextContent('−4.000.000 ₫')
    // Lọc "Tiết kiệm" chỉ còn các lần góp / rút
    await user.selectOptions(screen.getByLabelText('Lọc theo danh mục'), 'saving')
    expect(screen.getByText('Góp vào Laptop')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    await user.click(screen.getByRole('button', { name: 'Xóa mục tiêu Laptop' }))
    expect(await screen.findByText(/Chưa có mục tiêu nào/)).toBeInTheDocument()
  })

  it('không tạo được giao dịch định kỳ thì báo lỗi, không im lặng', async () => {
    fakeFailures.applyRecurring = true
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '5000000')
    await user.click(screen.getByRole('radio', { name: 'Nhà ở' }))
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), todayISO().split('-').reverse().join('/'))
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))

    expect(await screen.findByText(/chưa tạo được giao dịch: Tạo giao dịch định kỳ thất bại/)).toBeInTheDocument()
  })

  it('lần trả nợ không sửa / xóa được, điều chỉnh thì số nợ còn lại đúng theo; xóa khoản nợ thì xóa luôn các lần trả', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    await user.type(screen.getByLabelText('Nợ ai'), 'Nam')
    await user.type(screen.getByLabelText('Số tiền nợ (VND)'), '300000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản nợ' }))
    await user.click(await screen.findByRole('button', { name: 'Trả hết' }))
    await screen.findByText('Đã trả xong')

    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    await user.click(await screen.findByRole('button', { name: /^Điều chỉnh Trả nợ Nam −300\.000/ }))
    expect(screen.queryByRole('button', { name: /^(Sửa|Xóa) Trả nợ Nam/ })).not.toBeInTheDocument()
    // Thực tế mới trả 100k
    const dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    await user.clear(within(dialog).getByLabelText('Số tiền đúng (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền đúng (VND)'), '100000')
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))
    expect(await screen.findByText('Đã điều chỉnh còn 100.000 ₫', { normalizer: (t) => t.replace(/\s/g, ' ') })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    expect(await screen.findByText('Còn')).toBeInTheDocument()
    await user.click(screen.getByText('Lịch sử trả nợ (2)'))
    expect(screen.getByText('Điều chỉnh')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    await user.click(screen.getByRole('button', { name: 'Xóa khoản nợ Nam' }))
    await screen.findByText(/Chưa có khoản nợ nào/)

    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(await screen.findByText(/Chưa có giao dịch nào/)).toBeInTheDocument()
  })

  it('định kỳ trả nợ: mỗi tháng tự trả, lần cuối chỉ trả phần còn lại, trả đủ thì tự dừng', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    await user.type(screen.getByLabelText('Nợ ai'), 'Nam')
    await user.type(screen.getByLabelText('Số tiền nợ (VND)'), '5000000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản nợ' }))
    await screen.findByRole('heading', { name: 'Nam' })

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '2000000')
    await user.click(screen.getByRole('radio', { name: 'Trả nợ' }))
    // Không có ô tên: tên khoản tự đặt theo khoản nợ
    expect(screen.queryByLabelText('Tên khoản')).not.toBeInTheDocument()
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringMatching(/^Nam/), '+ Tạo khoản nợ mới'])
    await user.selectOptions(screen.getByLabelText('Khoản nợ cần trả'), screen.getByRole('option', { name: /^Nam \(còn 5\.000\.000/ }))
    // Bắt đầu ngày 1 của 2 tháng trước → 3 lần: 2tr, 2tr, 1tr
    const [y = '', m = ''] = addMonths(toMonthKey(todayISO()), -2).split('-')
    const month = (n: number) => addMonths(toMonthKey(todayISO()), n).split('-').reverse().join('/')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), `01/${m}/${y}`)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))

    expect(await screen.findByText('Đã trả xong, ngừng tự trả')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xóa Trả nợ Nam' })).toBeInTheDocument()
    expect(screen.getByText('Ngày 1 hằng tháng')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    expect(await screen.findByText('Đã trả xong')).toBeInTheDocument()
    // Lịch sử riêng của khoản nợ: 3 lần tự trả, nhóm theo tháng
    await user.click(screen.getByText('Lịch sử trả nợ (3)'))
    expect(screen.getAllByText('Tự trả')).toHaveLength(3)
    expect(screen.getByRole('region', { name: `Tháng ${month(0)}` })).toHaveTextContent(/1 lần, −1\.000\.000/)

    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    const rows = (await screen.findAllByRole('listitem')).map((li) => li.textContent?.replace(/\s/g, ' ') ?? '')
    expect(rows.filter((t) => /^Trả nợ Nam.*−2\.000\.000/.test(t))).toHaveLength(2)
    expect(rows.filter((t) => /^Trả nợ Nam.*−1\.000\.000/.test(t))).toHaveLength(1)
  })

  it('tiết kiệm định kỳ: tự góp vào mục tiêu, không vượt số còn thiếu, xóa khoản định kỳ thì xóa luôn các lần góp', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    await user.type(screen.getByLabelText('Tên mục tiêu'), 'Laptop')
    await user.type(screen.getByLabelText('Số tiền cần có (VND)'), '8000000')
    await user.click(screen.getByRole('button', { name: 'Thêm mục tiêu' }))
    await screen.findByRole('heading', { name: 'Laptop' })

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Tiết kiệm' }))
    // Không có ô tên: tên khoản lấy theo mục tiêu
    expect(screen.queryByLabelText('Tên khoản')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '3000000')
    // Chỉ có mục tiêu sẵn có + tạo mới, không có lựa chọn trống
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringMatching(/^Laptop/), '+ Tạo mục tiêu mới'])
    await user.selectOptions(screen.getByLabelText('Góp vào mục tiêu'), screen.getByRole('option', { name: /^Laptop/ }))
    // Ngày 1 của 2 tháng trước → 3 lần: 3tr, 3tr, 2tr
    const [y = '', m = ''] = addMonths(toMonthKey(todayISO()), -2).split('-')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), `01/${m}/${y}`)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản tiết kiệm định kỳ' }))
    expect(await screen.findByText('Đã đạt mục tiêu, ngừng tự góp')).toBeInTheDocument()
    expect(screen.getByText('Laptop')).toBeInTheDocument()
    expect(screen.getByText(/^Tiết kiệm, ngày 1 hằng tháng/)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    expect(await screen.findByText('Đã đạt')).toBeInTheDocument()
    await user.click(screen.getByText('Lịch sử góp và rút (3)'))
    // Lịch sử chỉ để xem: 3 lần tự góp, không có nút xóa
    expect(screen.getAllByText('Tự góp')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: /^Xóa lần/ })).not.toBeInTheDocument()

    // Tiền để dành không phải chi tiêu: hiện trong danh sách, khóa như lần góp tự động
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(await screen.findAllByText('Góp vào Laptop')).toHaveLength(3)
    expect(screen.getByText('Tổng chi').nextElementSibling).toHaveTextContent('−0 ₫')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('button', { name: 'Xóa Laptop' }))
    await screen.findByText(/Chưa có khoản định kỳ nào/)
    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    expect(await screen.findByRole('heading', { name: 'Laptop' })).toBeInTheDocument()
    expect(screen.getByText('Lịch sử góp và rút (0)')).toBeInTheDocument()
  })

  it('tiết kiệm định kỳ: tạo mục tiêu mới ngay trong form thì trang Tiết kiệm cũng có mục tiêu đó', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Tiết kiệm' }))
    expect(screen.getByText('Góp vào mục tiêu mới')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '1000000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản tiết kiệm định kỳ' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/tên mục tiêu/i)

    await user.type(screen.getByLabelText('Tên mục tiêu'), 'Du lịch')
    await user.type(screen.getByLabelText('Số tiền cần có (VND)'), '10000000')
    await user.clear(screen.getByLabelText('Số tiền mỗi tháng (VND)'))
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '1000000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản tiết kiệm định kỳ' }))
    expect(await screen.findByText('Du lịch')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    expect(await screen.findByRole('heading', { name: 'Du lịch' })).toBeInTheDocument()
    expect(screen.getAllByText(/Tự góp/).length).toBeGreaterThan(0)
  })

  it('định kỳ thu nợ: tạo khoản cho vay mới ngay trong form thì trang Nợ cũng có khoản đó', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    await user.click(screen.getByRole('radio', { name: 'Thu nợ' }))
    expect(screen.getByText('Thu cho khoản cho vay mới')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Ai nợ mình'), 'Ngọc')
    await user.type(screen.getByLabelText('Số tiền cho vay (VND)'), '3000000')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '1000000')
    // Ngày 1 của 2 tháng trước → 3 lần thu 1tr → thu đủ
    const [y = '', m = ''] = addMonths(toMonthKey(todayISO()), -2).split('-')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), `01/${m}/${y}`)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu định kỳ' }))
    expect(await screen.findByRole('button', { name: 'Xóa Thu nợ Ngọc' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    await user.click(screen.getByRole('button', { name: 'Người khác nợ mình' }))
    expect(await screen.findByRole('heading', { name: 'Ngọc' })).toBeInTheDocument()
    expect(screen.getByText('Đã thu đủ')).toBeInTheDocument()
  })

  it('trả nợ định kỳ: hiện ngày dự kiến trả xong, hoãn kỳ tới thì dời một tháng, bỏ hoãn thì trở lại', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Trả nợ' }))
    await user.type(screen.getByLabelText('Nợ ai'), 'Ngọc')
    await user.type(screen.getByLabelText('Số tiền nợ (VND)'), '60000000')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '5000000')
    // Bắt đầu ngày 1 tháng sau → chưa ghi lần nào, 12 lần
    const month = (n: number) => addMonths(toMonthKey(todayISO()), n).split('-').reverse().join('/')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), `01/${month(1)}`)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))
    await screen.findByRole('button', { name: 'Xóa Trả nợ Ngọc' })

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    const card = await screen.findByRole('article', { name: 'Ngọc' })
    expect(within(card).getByText(`01/${month(12)}`)).toBeInTheDocument()
    expect(within(card).getByText(/còn 12 lần/)).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: `Hoãn kỳ 01/${month(1)} của Trả nợ Ngọc` }))
    expect(await within(card).findByText(new RegExp(`Đã hoãn kỳ 01/${month(1)}`))).toBeInTheDocument()
    // Dải lịch: tháng hoãn có chữ "hoãn", lần tới dời sang tháng sau
    expect(within(card).getByText(`Tháng ${month(1)}: hoãn`)).toBeInTheDocument()
    expect(within(card).getByText(`Tháng ${month(2)}: lần tới, 5.000.000 ₫`, { normalizer: (t) => t.replace(/\s/g, ' ') })).toBeInTheDocument()
    expect(within(card).getByText(`01/${month(13)}`)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: `Hoãn thêm kỳ 01/${month(2)} của Trả nợ Ngọc` })).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: `Bỏ hoãn kỳ 01/${month(1)} của Trả nợ Ngọc` }))
    expect(await within(card).findByText(`01/${month(12)}`)).toBeInTheDocument()
    expect(within(card).queryByText(/Đã hoãn/)).not.toBeInTheDocument()
  })

  it('quên hoãn, kỳ đã tự trả: hoãn ghi dòng hoàn lại (không xóa lần trả), bỏ hoãn ghi lại', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    const nbsp = { normalizer: (t: string) => t.replace(/\s+/g, ' ') }
    const today = todayISO().split('-').reverse().join('/')

    // Trả nợ định kỳ bắt đầu hôm nay → app tự ghi lần trả của kỳ này ngay
    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Trả nợ' }))
    await user.type(screen.getByLabelText('Nợ ai'), 'Nam')
    await user.type(screen.getByLabelText('Số tiền nợ (VND)'), '12000000')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '4000000')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), today)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))
    await screen.findByRole('button', { name: 'Xóa Trả nợ Nam' })

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    const card = await screen.findByRole('article', { name: 'Nam' })
    expect(card).toHaveTextContent(/Còn 8\.000\.000/)
    // Kỳ hôm nay đã ghi → nút hoãn kỳ tới là tháng sau, còn nút hoãn kỳ đã ghi cho kỳ này
    await user.click(within(card).getByRole('button', { name: new RegExp(`^Hoãn kỳ đã ghi ${today} của Trả nợ Nam, hoàn lại 4\\.000\\.000\\s₫$`) }))
    expect(await within(card).findByText(new RegExp(`Kỳ ${today} đã hoãn sau khi tự ghi`))).toBeInTheDocument()
    expect(card).toHaveTextContent(/Còn 12\.000\.000/)
    expect(within(card).getByText(`Tháng ${today.slice(3)}: hoãn`)).toBeInTheDocument()
    await user.click(within(card).getByText('Lịch sử trả nợ (2)'))
    expect(within(card).getByText('Hoãn kỳ')).toBeInTheDocument()

    // Sổ Chi tiêu: lần trả cũ vẫn còn, thêm dòng hoàn lại; tổng chi về 0
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    const day = await screen.findByRole('region', { name: 'Hôm nay' })
    expect(within(day).getByText('Hoãn kỳ Trả nợ Nam')).toBeInTheDocument()
    expect(within(day).getByText('+4.000.000 ₫', nbsp)).toBeInTheDocument()
    expect(within(day).getByText('Trả nợ Nam')).toBeInTheDocument()
    expect(within(day).getByText(/Đã hoãn kỳ này, đã hoàn lại/)).toBeInTheDocument()
    expect(screen.getByText('Tổng chi').nextElementSibling).toHaveTextContent('−0 ₫')
    // Bỏ hoãn ngay trong sổ: dòng tự ghi đã hoãn chỉ còn nút Bỏ hoãn kỳ này (không xóa, không điều chỉnh số tiền lại)
    await user.click(within(day).getByRole('button', { name: /^Điều chỉnh Trả nợ Nam −4\.000\.000/ }))
    const dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    expect(within(dialog).queryByLabelText('Số tiền đúng (VND)')).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Xóa giao dịch' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Bỏ hoãn kỳ này' }))
    expect(await screen.findByText('Bỏ hoãn kỳ Trả nợ Nam')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Tổng chi').nextElementSibling).toHaveTextContent('−4.000.000 ₫')

    // Số nợ còn lại như cũ, kỳ này hoãn lại được
    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    const again = await screen.findByRole('article', { name: 'Nam' })
    expect(again).toHaveTextContent(/Còn 8\.000\.000/)
    expect(within(again).getByRole('button', { name: new RegExp(`^Hoãn kỳ đã ghi ${today} của Trả nợ Nam, hoàn lại 4\\.000\\.000\\s₫$`) })).toBeInTheDocument()
  })

  it('điều chỉnh ngay trong sổ: lần tự ghi (một lần, không xóa) và lần góp tiết kiệm (một lần, hoặc xóa)', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    const today = todayISO().split('-').reverse().join('/')

    // Lương định kỳ bắt đầu hôm nay → tự ghi 15tr
    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '15000000')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), today)
    await user.click(screen.getByRole('button', { name: /^Thêm khoản thu định kỳ/ }))
    await screen.findByRole('button', { name: /^Xóa / })

    // Thực nhận 14,5tr: điều chỉnh ngay trong sổ
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    await user.click(await screen.findByRole('button', { name: /^Điều chỉnh Lương \+15\.000\.000/ }))
    let dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    expect(within(dialog).queryByRole('button', { name: 'Xóa giao dịch' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Hoãn kỳ này' })).toBeInTheDocument()
    await user.clear(within(dialog).getByLabelText('Số tiền đúng (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền đúng (VND)'), '14500000')
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))
    expect(await screen.findByText(/Đã điều chỉnh còn 14\.500\.000/)).toBeInTheDocument()
    expect(screen.getByText('Tổng thu').nextElementSibling).toHaveTextContent('+14.500.000 ₫')

    // Góp tay 2tr vào mục tiêu, rồi điều chỉnh còn 1,5tr ngay trong sổ
    await user.click(screen.getByRole('link', { name: 'Tiết kiệm' }))
    await user.type(screen.getByLabelText('Tên mục tiêu'), 'Laptop')
    await user.type(screen.getByLabelText('Số tiền cần có (VND)'), '30000000')
    await user.click(screen.getByRole('button', { name: 'Thêm mục tiêu' }))
    const card = await screen.findByRole('article', { name: 'Laptop' })
    await user.type(within(card).getByLabelText('Số tiền góp hoặc rút cho Laptop'), '2000000')
    await user.click(within(card).getByRole('button', { name: 'Góp' }))
    await within(card).findByText('Lịch sử góp và rút (1)')

    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    await user.click(await screen.findByRole('button', { name: /^Điều chỉnh Góp vào Laptop −2\.000\.000/ }))
    dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    await user.clear(within(dialog).getByLabelText('Số tiền đúng (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền đúng (VND)'), '1500000')
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))
    expect(await screen.findByText('Điều chỉnh góp vào Laptop')).toBeInTheDocument()
    expect(screen.getByText(/Đã điều chỉnh còn 1\.500\.000/)).toBeInTheDocument()

    // Đã điều chỉnh → chỉ còn xóa; xóa thì mất cả dòng điều chỉnh
    await user.click(screen.getByRole('button', { name: /^Điều chỉnh Góp vào Laptop −2\.000\.000/ }))
    dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    expect(within(dialog).queryByLabelText('Số tiền đúng (VND)')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Xóa giao dịch' }))
    await waitFor(() => expect(screen.queryByText(/Góp vào Laptop/)).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Điều chỉnh góp vào Laptop')).not.toBeInTheDocument()
  })

  it('hoãn lần tự trả cuối (đã trả đủ, định kỳ đã tự dừng): khoản nợ mở lại, định kỳ chạy lại', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    const today = todayISO().split('-').reverse().join('/')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('radio', { name: 'Trả nợ' }))
    await user.type(screen.getByLabelText('Nợ ai'), 'Nam')
    await user.type(screen.getByLabelText('Số tiền nợ (VND)'), '4000000')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '4000000')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), today)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))
    expect(await screen.findByText('Đã trả xong, ngừng tự trả')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nợ' }))
    const card = await screen.findByRole('article', { name: 'Nam' })
    expect(within(card).getByText('Đã trả xong')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: /^Hoãn kỳ đã ghi .* của Trả nợ Nam/ }))
    await within(card).findByRole('button', { name: /^Bỏ hoãn kỳ đã ghi .* của Trả nợ Nam/ })
    expect(card).toHaveTextContent(/Còn 4\.000\.000/)

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    expect(await screen.findByRole('button', { name: 'Tạm dừng Trả nợ Nam' })).toBeInTheDocument()
  })

  it('tải dữ liệu lỗi thì hiện nút Thử lại', async () => {
    fakeFailures.nextFetch = true
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    await user.type(screen.getByLabelText('Tên hiển thị'), 'An')
    await user.type(screen.getByLabelText('Email'), 'an@vd.vn')
    await user.type(screen.getByLabelText('Mật khẩu (ít nhất 8 ký tự)'), 'matkhau123')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'matkhau123')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))

    expect(await screen.findByText('Không tải được dữ liệu.')).toBeInTheDocument()
    // "Thử lại" reset ErrorBoundary ngay trong click → component suspend lại bên trong act().
    // Phải dùng act bất đồng bộ và chờ "mạng" trả về trong đó, React mới render tiếp được.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
  })

  it('khoản định kỳ: ghi bù các tháng đã qua, không ghi trùng khi mở lại, tạm dừng và xóa', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    expect(screen.getByRole('heading', { name: 'Khoản định kỳ', level: 1 })).toBeInTheDocument()
    // "Khác" mới có ô tên
    await user.click(screen.getByRole('radio', { name: 'Khác' }))
    await user.type(screen.getByLabelText('Tên khoản'), 'Tiền nhà')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '5000000')
    // Bắt đầu ngày 1 của 2 tháng trước → đã đến hạn 3 lần (kể cả tháng này)
    const [startYear = '', startMonth = ''] = addMonths(toMonthKey(todayISO()), -2).split('-')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), `01/${startMonth}/${startYear}`)
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))

    expect(await screen.findByRole('button', { name: 'Tạm dừng Tiền nhà' })).toBeInTheDocument()
    expect(screen.getByText(/Lần tới:/)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(screen.getAllByText('(định kỳ)')).toHaveLength(3)

    // Mở lại app (đăng nhập lại → tải + đồng bộ lại): không sinh trùng
    await logout(user)
    await login(user, 'an@vd.vn')
    expect(await screen.findAllByText('(định kỳ)')).toHaveLength(3)

    await user.click(screen.getByRole('link', { name: 'Định kỳ' }))
    await user.click(screen.getByRole('button', { name: 'Tạm dừng Tiền nhà' }))
    expect(await screen.findByText('Đang tạm dừng')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp tục Tiền nhà' }))
    expect(await screen.findByText(/Lần tới:/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xóa Tiền nhà' }))
    expect(await screen.findByText(/Chưa có khoản định kỳ nào/)).toBeInTheDocument()
    // Xóa khoản định kỳ thì xóa luôn các giao dịch đã tạo từ nó
    await user.click(screen.getByRole('link', { name: 'Chi tiêu' }))
    expect(await screen.findByText(/Chưa có giao dịch nào/)).toBeInTheDocument()
  })

  it('giao dịch nhập tay: điều chỉnh một lần ghi thêm dòng chênh lệch, tổng chi đúng theo; sau đó chỉ còn xóa', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    await addExpense(user, '500000')
    const nbsp = { normalizer: (t: string) => t.replace(/\s/g, ' ') }

    expect(screen.queryByRole('button', { name: /^(Sửa|Xóa) Ăn uống/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /^Điều chỉnh Ăn uống −500\.000/ }))
    const dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    const amount = within(dialog).getByLabelText('Số tiền đúng (VND)')
    expect(amount).toHaveValue(500000)
    // Không đổi gì → báo lỗi
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('không cần điều chỉnh')
    await user.clear(within(dialog).getByLabelText('Số tiền đúng (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền đúng (VND)'), '50000')
    await user.type(within(dialog).getByLabelText('Lý do'), 'Nhập thừa số 0')
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))

    // Giao dịch gốc giữ nguyên, thêm dòng điều chỉnh +450.000; tổng chi còn 50.000
    expect(await screen.findByText('Điều chỉnh Ăn uống')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Đã điều chỉnh còn 50.000 ₫', nbsp)).toBeInTheDocument()
    expect(screen.getByText('Nhập thừa số 0')).toBeInTheDocument()
    expect(screen.getByText('+450.000 ₫', nbsp)).toBeInTheDocument()
    expect(screen.getByText('Tổng chi').nextElementSibling).toHaveTextContent('−50.000 ₫')

    // Đã điều chỉnh một lần: không điều chỉnh lại, chỉ còn xóa hẳn (xóa luôn dòng điều chỉnh)
    await user.click(screen.getByRole('button', { name: /^Điều chỉnh Ăn uống −500\.000/ }))
    const again = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    expect(within(again).queryByLabelText('Số tiền đúng (VND)')).not.toBeInTheDocument()
    expect(within(again).getByText(/đã điều chỉnh một lần, không điều chỉnh lại được/)).toBeInTheDocument()
    await user.click(within(again).getByRole('button', { name: 'Xóa giao dịch' }))
    expect(await screen.findByText(/Chưa có giao dịch nào/)).toBeInTheDocument()
  })

  it('điều chỉnh về 0 (bằng đúng số đã nhập) thì xóa hẳn giao dịch, không để lại dòng điều chỉnh', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    await addExpense(user, '100000')

    await user.click(await screen.findByRole('button', { name: /^Điều chỉnh Ăn uống −100\.000/ }))
    const dialog = screen.getByRole('dialog', { name: 'Điều chỉnh giao dịch' })
    await user.clear(within(dialog).getByLabelText('Số tiền đúng (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền đúng (VND)'), '0')
    await user.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }))
    expect(await screen.findByText(/Chưa có giao dịch nào/)).toBeInTheDocument()
    expect(screen.queryByText(/Điều chỉnh Ăn uống/)).not.toBeInTheDocument()
  })

  it('ngân sách: đặt hạn mức, chi vượt thì cảnh báo ở trang Ngân sách và Tổng quan', async () => {
    const user = userEvent.setup()
    render(<App />)
    await register(user, 'An', 'an@vd.vn')
    await addExpense(user, '150000') // Ăn uống, hôm nay

    await user.click(screen.getByRole('link', { name: 'Ngân sách' }))
    expect(screen.getByRole('heading', { level: 1, name: /^Ngân sách tháng/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đặt hạn mức Ăn uống' }))
    const dialog = screen.getByRole('dialog', { name: 'Hạn mức Ăn uống' })
    await user.type(within(dialog).getByLabelText('Hạn mức mỗi tháng (VND)'), '100000')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu hạn mức' }))

    expect(await screen.findByRole('button', { name: 'Sửa hạn mức Ăn uống' })).toBeInTheDocument()
    expect(screen.getAllByText(/Vượt 50\.000/).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('link', { name: 'Tổng quan' }))
    expect(within(screen.getByRole('region', { name: 'Chi theo danh mục' })).getByText(/Vượt 50\.000/)).toBeInTheDocument()

    // Bỏ hạn mức (trang Tổng quan có thêm link "Ngân sách" trong card → bấm link ở menu)
    await user.click(within(screen.getByRole('navigation', { name: 'Trang' })).getByRole('link', { name: 'Ngân sách' }))
    await user.click(screen.getByRole('button', { name: 'Sửa hạn mức Ăn uống' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Bỏ hạn mức' }))
    expect(await screen.findByRole('button', { name: 'Đặt hạn mức Ăn uống' })).toBeInTheDocument()
  })

  it('đường dẫn lạ hiện trang 404', async () => {
    window.history.replaceState(null, '', '/khong-co')
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    await user.type(screen.getByLabelText('Tên hiển thị'), 'An')
    await user.type(screen.getByLabelText('Email'), 'an@vd.vn')
    await user.type(screen.getByLabelText('Mật khẩu (ít nhất 8 ký tự)'), 'matkhau123')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'matkhau123')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })
})
