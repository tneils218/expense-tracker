import { useTransition } from 'react'
import { formatDate } from '../lib/format'
import { payoffLabel, type AutoPlan } from '../lib/recurring'
import { colorTransition, focusRing } from '../lib/styles'

interface Props {
  plan: AutoPlan
  /** Tên dùng trong nhãn nút cho trình đọc màn hình ("Hoãn kỳ 25/12/2026 của Trả nợ Nam") */
  subject: string
  /** skip = true: hoãn kỳ tới; false: bỏ hoãn kỳ hoãn gần nhất */
  onSkip: (skip: boolean) => Promise<void>
}

const linkButton = `rounded font-medium text-accent hover:underline disabled:opacity-50 ${colorTransition} ${focusRing}`

/**
 * Dòng phụ của khoản tự trả / thu / góp: dự kiến xong, các kỳ đang hoãn, nút hoãn / bỏ hoãn.
 * Hoãn = app bỏ qua kỳ đó (không ghi), lịch và ngày dự kiến xong dời thêm một tháng.
 */
export function PlanSchedule({ plan, subject, onSkip }: Props) {
  const [isPending, startTransition] = useTransition()
  const { estimate, skipped, next } = plan
  const lastSkipped = skipped.at(-1)
  const skipLabel = skipped.length > 0 ? 'Hoãn thêm kỳ' : 'Hoãn kỳ'

  return (
    <>
      {estimate && (
        <p>
          {payoffLabel(plan.rule)} <span className="font-medium text-gray-900">{formatDate(estimate.date)}</span>
          {estimate.count > 1 && <>, còn {estimate.count} lần</>}
        </p>
      )}
      {skipped.length > 0 && (
        <p>
          Đã hoãn kỳ {skipped.map(formatDate).join(', ')}{' '}
          <button
            type="button"
            disabled={isPending}
            aria-label={`Bỏ hoãn kỳ ${lastSkipped ? formatDate(lastSkipped) : ''} của ${subject}`}
            onClick={() => startTransition(() => onSkip(false))}
            className={linkButton}
          >
            Bỏ hoãn
          </button>
        </p>
      )}
      {next && (
        <p>
          <button
            type="button"
            disabled={isPending}
            aria-label={`${skipLabel} ${formatDate(next)} của ${subject}`}
            onClick={() => startTransition(() => onSkip(true))}
            className={linkButton}
          >
            {skipLabel} {formatDate(next)}
          </button>
        </p>
      )}
    </>
  )
}
