import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DatePicker } from './DatePicker'

function setup(defaultValue = '2026-12-04') {
  const { container } = render(<DatePicker name="date" aria-label="Ngày" defaultValue={defaultValue} />)
  const hidden = () => container.querySelector<HTMLInputElement>('input[name="date"]')?.value
  return { user: userEvent.setup(), hidden }
}

describe('<DatePicker />', () => {
  it('hiện ngày kiểu Việt Nam, gửi đi dạng ISO', () => {
    const { hidden } = setup()
    expect(screen.getByLabelText('Ngày')).toHaveValue('04/12/2026')
    expect(hidden()).toBe('2026-12-04')
  })

  it('mở lịch tiếng Việt, chọn ngày thì đóng lịch và điền ô', async () => {
    const { user, hidden } = setup()
    await user.click(screen.getByRole('button', { name: 'Mở lịch' }))
    const dialog = screen.getByRole('dialog', { name: 'Chọn ngày' })
    expect(within(dialog).getByText('Tháng 12, 2026')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Đến tháng tiếp theo' })).toBeInTheDocument()

    await user.click(within(dialog).getByText('15'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Ngày')).toHaveValue('15/12/2026')
    expect(hidden()).toBe('2026-12-15')
  })

  it('Esc đóng lịch', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Mở lịch' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('gõ ngày không có thật → đánh dấu sai, giá trị gửi đi rỗng', async () => {
    const { user, hidden } = setup()
    const input = screen.getByLabelText('Ngày')
    await user.clear(input)
    await user.type(input, '31/02/2026')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(hidden()).toBe('')
  })
})
