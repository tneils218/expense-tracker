import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { goalProgress } from '../lib/goals'
import type { GoalContribution, SavingsGoal } from '../types/goal'
import { GoalCard } from './GoalCard'

const goal: SavingsGoal = { id: 'g1', name: 'Quỹ dự phòng', target: 10_000_000, deadline: '2027-03-31' }
const history: GoalContribution[] = [{ id: 'c1', goalId: 'g1', amount: 2_000_000, date: '2026-11-01' }]

function setup(contributions: GoalContribution[] = history) {
  const onContribute = vi.fn(async () => null)
  const onEdit = vi.fn(async () => null)
  const onDeleteContribution = vi.fn(async () => {})
  render(
    <GoalCard
      goal={goal}
      progress={goalProgress(goal, contributions, '2026-12-04')}
      history={contributions}
      onContribute={onContribute}
      onDeleteContribution={onDeleteContribution}
      onEdit={onEdit}
      onDelete={vi.fn(async () => {})}
    />,
  )
  return { user: userEvent.setup(), onContribute, onEdit, onDeleteContribution }
}

describe('<GoalCard />', () => {
  it('hiện tiến độ và số cần để dành mỗi tháng', () => {
    setup()
    expect(screen.getByRole('progressbar', { name: 'Tiến độ Quỹ dự phòng' })).toHaveAttribute('aria-valuenow', '20')
    // Còn thiếu 8.000.000 chia 4 tháng (12, 1, 2, 3)
    expect(screen.getByText(/Cần để dành khoảng/)).toHaveTextContent(/2\.000\.000\s₫ mỗi tháng trong 4 tháng tới/)
  })

  it('góp là số dương', async () => {
    const { user, onContribute } = setup()
    await user.type(screen.getByLabelText('Số tiền góp hoặc rút cho Quỹ dự phòng'), '500000')
    await user.clear(screen.getByLabelText('Ngày góp hoặc rút cho Quỹ dự phòng'))
    await user.type(screen.getByLabelText('Ngày góp hoặc rút cho Quỹ dự phòng'), '04/12/2026')
    await user.click(screen.getByRole('button', { name: 'Góp' }))
    expect(onContribute).toHaveBeenCalledExactlyOnceWith({ goalId: 'g1', amount: 500_000, date: '2026-12-04' })
  })

  it('rút là số âm; rút quá số đã để dành thì báo lỗi', async () => {
    const { user, onContribute } = setup()
    const amount = screen.getByLabelText('Số tiền góp hoặc rút cho Quỹ dự phòng')
    await user.type(amount, '3000000')
    await user.click(screen.getByRole('button', { name: 'Rút' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể rút quá số đã để dành')
    expect(onContribute).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Số tiền góp hoặc rút cho Quỹ dự phòng'))
    await user.type(screen.getByLabelText('Số tiền góp hoặc rút cho Quỹ dự phòng'), '500000')
    await user.click(screen.getByRole('button', { name: 'Rút' }))
    expect(onContribute).toHaveBeenCalledWith(expect.objectContaining({ amount: -500_000 }))
  })

  it('chưa để dành đồng nào thì không rút được', () => {
    setup([])
    expect(screen.getByRole('button', { name: 'Rút' })).toBeDisabled()
  })

  it('xóa một lần góp trong lịch sử; sửa mục tiêu qua hộp thoại', async () => {
    const { user, onDeleteContribution, onEdit } = setup()
    await user.click(screen.getByText('Lịch sử góp và rút (1)'))
    await user.click(screen.getByRole('button', { name: /^Xóa lần Góp 2\.000\.000\s₫ ngày 01\/11\/2026$/ }))
    expect(onDeleteContribution).toHaveBeenCalledExactlyOnceWith('c1')

    await user.click(screen.getByRole('button', { name: 'Sửa mục tiêu Quỹ dự phòng' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa mục tiêu Quỹ dự phòng' })
    await user.clear(within(dialog).getByLabelText('Số tiền cần có (VND)'))
    await user.type(within(dialog).getByLabelText('Số tiền cần có (VND)'), '12000000')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))
    expect(onEdit).toHaveBeenCalledExactlyOnceWith({ name: 'Quỹ dự phòng', target: 12_000_000, deadline: '2027-03-31' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
