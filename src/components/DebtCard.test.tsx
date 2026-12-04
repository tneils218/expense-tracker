import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { debtProgress } from '../lib/debt'
import type { Debt } from '../types/debt'
import { DebtCard } from './DebtCard'

const debt: Debt = { id: 'd1', direction: 'owe', creditor: 'Ngân hàng', amount: 1_000_000, startDate: '2026-10-01' }
const progress = debtProgress(debt, [], '2026-12-04') // còn 1.000.000

function setup() {
  const onPay = vi.fn(async () => null)
  const onEdit = vi.fn(async () => null)
  render(<DebtCard debt={debt} progress={progress} onPay={onPay} onDelete={vi.fn(async () => {})} onEdit={onEdit} />)
  return { user: userEvent.setup(), onPay, onEdit }
}

describe('<DebtCard />', () => {
  it('trả một phần', async () => {
    const { user, onPay } = setup()
    await user.type(screen.getByLabelText('Số tiền trả cho Ngân hàng'), '250000')
    await user.clear(screen.getByLabelText('Ngày trả cho Ngân hàng'))
    await user.type(screen.getByLabelText('Ngày trả cho Ngân hàng'), '04/12/2026')
    await user.click(screen.getByRole('button', { name: 'Trả' }))

    expect(onPay).toHaveBeenCalledExactlyOnceWith({
      kind: 'expense',
      category: 'debt',
      debtId: 'd1',
      amount: 250_000,
      date: '2026-12-04',
    })
  })

  it('"Trả hết" trả đúng số còn lại, không cần nhập số tiền', async () => {
    const { user, onPay } = setup()
    await user.click(screen.getByRole('button', { name: 'Trả hết' }))
    expect(onPay).toHaveBeenCalledWith(expect.objectContaining({ amount: 1_000_000 }))
  })

  it('báo lỗi khi trả vượt số còn lại', async () => {
    const { user, onPay } = setup()
    await user.type(screen.getByLabelText('Số tiền trả cho Ngân hàng'), '2000000')
    await user.click(screen.getByRole('button', { name: 'Trả' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('vượt quá số nợ còn lại')
    expect(screen.getByLabelText('Số tiền trả cho Ngân hàng')).toHaveAttribute('aria-invalid', 'true')
    expect(onPay).not.toHaveBeenCalled()
  })

  it('đã trả xong thì ẩn form trả', () => {
    render(
      <DebtCard
        debt={debt}
        progress={{ ...progress, paid: 1_000_000, remaining: 0, percent: 100, isPaidOff: true }}
        onPay={vi.fn(async () => null)}
        onDelete={vi.fn(async () => {})}
        onEdit={vi.fn(async () => null)}
      />,
    )
    expect(screen.getByText('Đã trả xong')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Trả' })).not.toBeInTheDocument()
  })

  it('sửa khoản nợ: không cho số tiền nhỏ hơn số đã trả, hợp lệ thì lưu và đóng hộp thoại', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn(async () => null)
    const paidSome = debtProgress(debt, [{ id: 'p1', kind: 'expense', category: 'debt', debtId: 'd1', amount: 400_000, date: '2026-11-01' }], '2026-12-04')
    render(<DebtCard debt={debt} progress={paidSome} onPay={vi.fn(async () => null)} onDelete={vi.fn(async () => {})} onEdit={onEdit} />)

    await user.click(screen.getByRole('button', { name: 'Sửa khoản nợ Ngân hàng' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa khoản nợ Ngân hàng' })
    const amount = within(dialog).getByLabelText('Số tiền nợ (VND)')
    expect(amount).toHaveValue(1_000_000)

    await user.clear(amount)
    await user.type(amount, '300000')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('không được nhỏ hơn số đã trả')
    expect(onEdit).not.toHaveBeenCalled()

    await user.clear(within(dialog).getByLabelText('Nợ ai'))
    await user.type(within(dialog).getByLabelText('Nợ ai'), 'Ngân hàng ACB')
    await user.clear(within(dialog).getByLabelText('Số tiền nợ (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền nợ (VND)'), '1200000')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))
    expect(onEdit).toHaveBeenCalledExactlyOnceWith({ direction: 'owe', creditor: 'Ngân hàng ACB', amount: 1_200_000, startDate: '2026-10-01' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('khoản cho vay: nút "Thu" tạo khoản thu nợ, nhãn dùng chữ "thu"', async () => {
    const user = userEvent.setup()
    const loan: Debt = { id: 'l1', direction: 'lent', creditor: 'Hùng', amount: 2_000_000, startDate: '2026-11-01' }
    const onPay = vi.fn(async () => null)
    render(
      <DebtCard
        debt={loan}
        progress={debtProgress(loan, [], '2026-12-04')}
        onPay={onPay}
        onDelete={vi.fn(async () => {})}
        onEdit={vi.fn(async () => null)}
      />,
    )
    expect(screen.getByText(/Cho vay ngày/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sửa khoản cho vay Hùng' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Số tiền thu từ Hùng'), '500000')
    await user.click(screen.getByRole('button', { name: 'Thu' }))
    expect(onPay).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ kind: 'income', source: 'debt', debtId: 'l1', amount: 500_000 }))
  })
})
