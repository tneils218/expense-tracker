import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CashflowChart } from './CashflowChart'
import { SpendingTrendChart } from './SpendingTrendChart'

const flows = [
  { month: '2026-11', income: 20_000_000, expense: 15_000_000 },
  { month: '2026-12', income: 25_000_000, expense: 9_730_000 },
]

describe('<CashflowChart />', () => {
  it('mỗi tháng là một vùng focus được, tooltip hiện thu/chi/chênh lệch', async () => {
    const user = userEvent.setup()
    render(<CashflowChart data={flows} />)
    const dec = // formatVND dùng dấu cách không ngắt (U+00A0) trước ₫ → so khớp bằng \s
    screen.getByRole('img', { name: /^Tháng 12\/2026: thu 25\.000\.000\s₫, chi 9\.730\.000\s₫$/ })

    await user.tab()
    await user.tab()
    expect(dec).toHaveFocus()
    const tip = screen.getByRole('status')
    expect(tip).toHaveTextContent('Tháng 12/2026')
    expect(tip).toHaveTextContent('Chênh lệch +15.270.000 ₫')
  })

  it('có bảng số liệu thay thế', () => {
    render(<CashflowChart data={flows} />)
    const table = screen.getByRole('table', { name: 'Thu và chi theo tháng' })
    expect(within(table).getByRole('row', { name: /Tháng 11\/2026 20\.000\.000\s₫ 15\.000\.000\s₫/ })).toBeInTheDocument()
  })
})

describe('<SpendingTrendChart />', () => {
  it('bàn phím: focus vào hôm nay, mũi tên trái lùi một ngày', () => {
    render(<SpendingTrendChart current={[100, 300]} previous={[50, 80, 90]} days={31} />)
    const plot = screen.getByRole('img', { name: /phím mũi tên/ })

    fireEvent.focus(plot)
    expect(screen.getByRole('status')).toHaveTextContent('Ngày 2')
    fireEvent.keyDown(plot, { key: 'ArrowLeft' })
    const tip = screen.getByRole('status')
    expect(tip).toHaveTextContent('Ngày 1')
    expect(tip).toHaveTextContent('100 ₫')
    expect(tip).toHaveTextContent('50 ₫')
  })
})
