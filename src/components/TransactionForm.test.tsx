import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TransactionForm } from './TransactionForm'

describe('<TransactionForm />', () => {
  it('đổi Chi/Thu → đổi nhóm lựa chọn, submit gọi onAdd với dữ liệu đúng kiểu', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn(async () => null)
    render(<TransactionForm onSubmit={onAdd} />)

    expect(screen.getByRole('group', { name: 'Danh mục' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    expect(screen.queryByRole('group', { name: 'Danh mục' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Thưởng' }))
    await user.type(screen.getByLabelText('Số tiền'), '500000')
    await user.clear(screen.getByLabelText('Ngày'))
    await user.type(screen.getByLabelText('Ngày'), '04/12/2026')
    await user.type(screen.getByLabelText('Ghi chú'), 'Thưởng cuối năm')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu' }))

    expect(onAdd).toHaveBeenCalledExactlyOnceWith({
      kind: 'income',
      source: 'bonus',
      amount: 500_000,
      date: '2026-12-04',
      note: 'Thưởng cuối năm',
    })
  })

  it('báo lỗi, không gọi onAdd khi amount <= 0, và giữ lại danh mục đã chọn', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn(async () => null)
    render(<TransactionForm onSubmit={onAdd} />)

    await user.click(screen.getByRole('radio', { name: 'Đi lại' }))
    await user.type(screen.getByLabelText('Số tiền'), '0')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản chi' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Số tiền phải lớn hơn 0')
    expect(screen.getByRole('radio', { name: 'Đi lại' })).toBeChecked()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('khoản thu bị báo lỗi rồi sửa lại: vẫn gửi đi là khoản thu (form reset không làm mất loại)', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn(async () => null)
    render(<TransactionForm onSubmit={onAdd} />)

    await user.click(screen.getByRole('radio', { name: 'Khoản thu' }))
    await user.click(screen.getByRole('radio', { name: 'Lương' }))
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Số tiền'))
    await user.type(screen.getByLabelText('Số tiền'), '1000000')
    await user.click(screen.getByRole('button', { name: 'Thêm khoản thu' }))
    expect(onAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ kind: 'income', source: 'salary', amount: 1_000_000 }))
  })
})
