import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecurringForm } from './RecurringForm'

describe('<RecurringForm />', () => {
  it('khoản thu định kỳ hợp lệ → gọi onAdd', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn().mockResolvedValue(null)
    render(<RecurringForm onSubmit={onAdd} />)

    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    await user.click(screen.getByRole('radio', { name: 'Lương' }))
    // Không chọn "Khác" → không có ô tên, tên khoản lấy theo nguồn thu
    expect(screen.queryByLabelText('Tên khoản')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '20000000')
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), '31/01/2027')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu định kỳ' }))

    expect(onAdd).toHaveBeenCalledExactlyOnceWith({
      kind: 'income',
      source: 'salary',
      name: 'Lương',
      amount: 20_000_000,
      dayOfMonth: 31,
      startMonth: '2027-01',
    })
  })

  it('chọn "Khác" thì hiện ô tên; thiếu tên → báo lỗi, giữ số tiền đã nhập', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<RecurringForm onSubmit={onAdd} />)

    await user.click(screen.getByRole('radio', { name: 'Khác' }))
    expect(screen.getByLabelText('Tên khoản')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '250000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Nhập tên khoản')
    expect(screen.getByLabelText('Số tiền mỗi tháng (VND)')).toHaveValue(250000)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('sửa khoản cũ có tên riêng: vẫn hiện ô tên để không mất tên', () => {
    render(
      <RecurringForm
        onSubmit={vi.fn()}
        initial={{ id: 'r1', kind: 'expense', category: 'housing', name: 'Tiền nhà', amount: 1, dayOfMonth: 5, startMonth: '2026-12', lastPeriod: null, active: true }}
      />,
    )
    expect(screen.getByLabelText('Tên khoản')).toHaveValue('Tiền nhà')
  })
})
