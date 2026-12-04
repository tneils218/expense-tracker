import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AmountInput } from './AmountInput'

describe('<AmountInput />', () => {
  it('gõ tắt → hiện gợi ý; bấm gợi ý → điền số và hiện dạng có dấu chấm', async () => {
    const user = userEvent.setup()
    render(
      <form>
        <AmountInput name="amount" aria-label="Số tiền" />
      </form>,
    )
    await user.type(screen.getByLabelText('Số tiền'), '15')
    const group = screen.getByRole('group', { name: 'Gợi ý số tiền' })
    expect(group).toHaveTextContent('15.000')

    await user.click(screen.getByRole('button', { name: '150.000' }))
    expect(screen.getByLabelText('Số tiền')).toHaveValue(150_000)
    expect(screen.queryByRole('group', { name: 'Gợi ý số tiền' })).not.toBeInTheDocument()
    expect(screen.getByText('150.000 ₫')).toBeInTheDocument()
  })
})
