import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecurringForm } from './RecurringForm'

describe('<RecurringForm />', () => {
  it('khoản thu định kỳ hợp lệ → gọi onAdd', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn().mockResolvedValue(null)
    render(<RecurringForm onSubmit={onAdd} />)

    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    await user.type(screen.getByLabelText('Tên khoản'), 'Lương công ty')
    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '20000000')
    await user.click(screen.getByRole('radio', { name: 'Lương' }))
    await user.clear(screen.getByLabelText('Ngày bắt đầu'))
    await user.type(screen.getByLabelText('Ngày bắt đầu'), '31/01/2027')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu định kỳ' }))

    expect(onAdd).toHaveBeenCalledExactlyOnceWith({
      kind: 'income',
      source: 'salary',
      name: 'Lương công ty',
      amount: 20_000_000,
      dayOfMonth: 31,
      startMonth: '2027-01',
    })
  })

  it('thiếu tên → báo lỗi, giữ số tiền đã nhập', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<RecurringForm onSubmit={onAdd} />)

    await user.type(screen.getByLabelText('Số tiền mỗi tháng (VND)'), '250000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi định kỳ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Nhập tên khoản')
    expect(screen.getByLabelText('Số tiền mỗi tháng (VND)')).toHaveValue(250000)
    expect(onAdd).not.toHaveBeenCalled()
  })
})
