import { Check, Flag, SkipForward, Undo2 } from 'lucide-react'
import { Fragment, useTransition } from 'react'
import { formatDate, formatVND, todayISO } from '../lib/format'
import { payoffLabel, type AutoPlan, type TimelineItem, type TimelineState } from '../lib/recurring'
import { colorTransition, focusRing } from '../lib/styles'
import type { SkipAction } from '../types/recurring'

interface Props {
  plan: AutoPlan
  /** Tên dùng trong nhãn nút cho trình đọc màn hình ("Hoãn kỳ 25/12/2026 của Trả nợ Nam") */
  subject: string
  /** skip / unskip: hoãn kỳ tới / bỏ hoãn; reverse / restore: hoãn kỳ đã tự ghi (ghi dòng hoàn lại) / bỏ hoãn kỳ đó */
  onSkip: (action: SkipAction) => Promise<void>
  /** card: dải lịch theo tháng + nút có icon (thẻ nợ / mục tiêu); compact: chỉ chữ (danh sách Định kỳ) */
  variant?: 'card' | 'compact'
}

const linkButton = `rounded font-medium text-accent hover:underline disabled:opacity-50 ${colorTransition} ${focusRing}`
const pillButton = `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium disabled:opacity-50 ${colorTransition} ${focusRing}`

/** Chữ dưới tên tháng và cách tô của từng trạng thái — luôn có chữ / icon, không chỉ dựa vào màu */
const LOOK: Record<TimelineState, { label: string; className: string }> = {
  done: { label: 'Đã ghi', className: 'bg-income/10 text-income' },
  skipped: { label: 'Hoãn', className: 'border border-dashed border-gray-300 text-gray-500' },
  next: { label: 'Lần tới', className: 'bg-accent/10 text-accent ring-1 ring-accent' },
  planned: { label: '', className: 'bg-gray-100 text-gray-600' },
  final: { label: 'Xong', className: 'bg-gray-100 text-gray-900' },
}

/** "T12", sang năm khác thì "T1/27" */
function monthLabel(period: string, thisYear: string): string {
  const [year = '', month = ''] = period.split('-')
  return year === thisYear ? `T${Number(month)}` : `T${Number(month)}/${year.slice(2)}`
}

function Pill({ item, thisYear, doneWord }: { item: TimelineItem; thisYear: string; doneWord: string }) {
  const look = LOOK[item.state]
  const label = item.state === 'done' ? doneWord : item.state === 'planned' ? formatDate(item.date).slice(0, 5) : look.label
  // Tên đầy đủ cho trình đọc màn hình: "Tháng 12/2026: hoãn"
  const [year, month] = item.period.split('-')
  const spoken = `Tháng ${month}/${year}: ${item.state === 'planned' ? `ngày ${formatDate(item.date)}` : label.toLowerCase()}${
    item.amount > 0 ? `, ${formatVND(item.amount)}` : ''
  }`
  return (
    <li className={`min-w-14 rounded-lg px-2 py-1.5 text-center leading-tight ${look.className}`} title={spoken}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="block">
        <span className={`block text-sm font-semibold ${item.state === 'skipped' ? 'line-through' : ''}`}>
          {monthLabel(item.period, thisYear)}
        </span>
        <span className="flex items-center justify-center gap-0.5 text-xs">
          {item.state === 'done' && <Check size={12} />}
          {item.state === 'final' && <Flag size={12} />}
          {label}
        </span>
      </span>
    </li>
  )
}

/** Động từ theo loại: trả nợ / chi → trả, thu → thu, tiết kiệm → góp */
function verbOf(plan: AutoPlan): string {
  return plan.rule.kind === 'saving' ? 'góp' : plan.rule.kind === 'income' ? 'thu' : 'trả'
}

/**
 * Lịch của khoản tự trả / thu / góp: dự kiến xong, các kỳ đang hoãn, nút hoãn / bỏ hoãn.
 * Hoãn kỳ chưa tới = app bỏ qua kỳ đó (không ghi), lịch và ngày dự kiến xong dời thêm một tháng.
 * Kỳ đã tự ghi (quên hoãn trước ngày đến hạn) vẫn hoãn được tới trước kỳ sau: giao dịch không xóa được nên
 * app ghi thêm một dòng hoàn lại; bỏ hoãn thì ghi lại.
 */
export function PlanSchedule({ plan, subject, onSkip, variant = 'compact' }: Props) {
  const [isPending, startTransition] = useTransition()
  const { estimate, skipped, next, timeline, recorded } = plan
  const lastSkipped = skipped.at(-1)
  const skipLabel = skipped.length > 0 ? 'Hoãn thêm kỳ' : 'Hoãn kỳ'
  const run = (action: SkipAction) => () => startTransition(() => onSkip(action))
  const skip = run('skip')
  const unskip = run('unskip')
  const verb = verbOf(plan)
  // Kỳ đã tự ghi: hoãn (ghi dòng hoàn lại) hoặc bỏ hoãn (ghi lại)
  const recordedDate = recorded ? formatDate(recorded.tx.date) : ''
  const recordedAmount = recorded ? formatVND(recorded.amount) : ''
  const reverseName = `Hoãn kỳ đã ghi ${recordedDate} của ${subject}, hoàn lại ${recordedAmount}`
  const restoreName = `Bỏ hoãn kỳ đã ghi ${recordedDate} của ${subject}, ghi lại ${recordedAmount}`
  const reverseHint = recorded
    ? `Kỳ ${recordedDate} đã tự ghi ${recordedAmount}. Thực tế chưa ${verb} thì hoãn trước ${formatDate(recorded.until)}: app ghi thêm một dòng hoàn lại, lần ghi cũ vẫn giữ trong sổ.`
    : ''
  const restoredNote = recorded?.skipped && (
    <>
      Kỳ {recordedDate} đã hoãn sau khi tự ghi: đã ghi dòng hoàn lại {recordedAmount}. Bỏ hoãn được tới trước {formatDate(recorded.until)}.
    </>
  )
  const skipName = next ? `${skipLabel} ${formatDate(next)} của ${subject}` : ''
  const unskipName = `Bỏ hoãn kỳ ${lastSkipped ? formatDate(lastSkipped) : ''} của ${subject}`
  const estimateText = estimate && (
    <>
      {payoffLabel(plan.rule)} <span className="font-medium text-gray-900">{formatDate(estimate.date)}</span>
      {estimate.count > 1 && <>, còn {estimate.count} lần</>}
    </>
  )

  if (variant === 'compact') {
    return (
      <>
        {estimateText && <p>{estimateText}</p>}
        {recorded && !recorded.skipped && (
          <p>
            <button type="button" disabled={isPending} aria-label={reverseName} title={reverseHint} onClick={run('reverse')} className={linkButton}>
              Hoãn kỳ {recordedDate} (đã ghi)
            </button>
          </p>
        )}
        {recorded?.skipped && (
          <p>
            {restoredNote}{' '}
            <button type="button" disabled={isPending} aria-label={restoreName} onClick={run('restore')} className={linkButton}>
              Bỏ hoãn
            </button>
          </p>
        )}
        {skipped.length > 0 && (
          <p>
            Đã hoãn kỳ {skipped.map(formatDate).join(', ')}{' '}
            <button type="button" disabled={isPending} aria-label={unskipName} onClick={unskip} className={linkButton}>
              Bỏ hoãn
            </button>
          </p>
        )}
        {next && (
          <p>
            <button type="button" disabled={isPending} aria-label={skipName} onClick={skip} className={linkButton}>
              {skipLabel} {formatDate(next)}
            </button>
          </p>
        )}
      </>
    )
  }

  const thisYear = todayISO().slice(0, 4)
  const doneWord = plan.rule.kind === 'saving' ? 'Đã góp' : plan.rule.kind === 'income' ? 'Đã thu' : 'Đã trả'

  return (
    <section aria-label={`Lịch tự ${verb} ${subject}`} className="space-y-3 rounded-lg border border-gray-200 p-3">
      {timeline.items.length > 0 && (
        <ol className="flex flex-wrap gap-1.5">
          {timeline.items.map((item, i) => (
            <Fragment key={item.period}>
              {/* "…" đứng ngay trước kỳ xong khi lịch dài */}
              {timeline.hidden > 0 && i === timeline.items.length - 1 && (
                <li className="grid min-w-10 place-items-center px-1 text-sm text-gray-500" title={`${timeline.hidden} kỳ nữa`}>
                  <span aria-hidden="true">…</span>
                  <span className="sr-only">{timeline.hidden} kỳ nữa</span>
                </li>
              )}
              <Pill item={item} thisYear={thisYear} doneWord={doneWord} />
            </Fragment>
          ))}
        </ol>
      )}

      {estimateText && <p className="text-sm text-gray-600">{estimateText}</p>}

      {skipped.length > 0 && (
        <p className="text-sm text-gray-600">
          Đã hoãn kỳ {skipped.map(formatDate).join(', ')}: tháng đó không tự {verb}, lịch dời {skipped.length} tháng.
        </p>
      )}

      {restoredNote && <p className="text-sm text-gray-600">{restoredNote}</p>}

      {(next || skipped.length > 0 || recorded) && (
        <div className="flex flex-wrap gap-2">
          {recorded && !recorded.skipped && (
            <button
              type="button"
              disabled={isPending}
              aria-label={reverseName}
              title={reverseHint}
              onClick={run('reverse')}
              className={`${pillButton} border-gray-300 text-gray-700 hover:border-accent hover:text-accent`}
            >
              <SkipForward size={14} aria-hidden="true" />
              Hoãn kỳ {recordedDate} (đã ghi)
            </button>
          )}
          {recorded?.skipped && (
            <button
              type="button"
              disabled={isPending}
              aria-label={restoreName}
              onClick={run('restore')}
              className={`${pillButton} border-transparent text-accent hover:bg-accent/10`}
            >
              <Undo2 size={14} aria-hidden="true" />
              Bỏ hoãn {recordedDate}
            </button>
          )}
          {next && (
            <button
              type="button"
              disabled={isPending}
              aria-label={skipName}
              onClick={skip}
              className={`${pillButton} border-gray-300 text-gray-700 hover:border-accent hover:text-accent`}
            >
              <SkipForward size={14} aria-hidden="true" />
              {skipLabel} {formatDate(next)}
            </button>
          )}
          {skipped.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              aria-label={unskipName}
              onClick={unskip}
              className={`${pillButton} border-transparent text-accent hover:bg-accent/10`}
            >
              <Undo2 size={14} aria-hidden="true" />
              Bỏ hoãn
            </button>
          )}
        </div>
      )}
    </section>
  )
}
