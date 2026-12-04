import { useId, type ReactNode } from 'react'
import { colorTransition, focusRing } from '../lib/styles'

interface Props {
  title: string
  children: ReactNode
  /** Nhãn nút xác nhận ("Xóa giao dịch") */
  confirmLabel: string
  pending?: boolean
  /** Nút xác nhận là nút submit của form chứa hộp thoại (gửi `name`/`value` kèm) */
  confirmName?: string
  confirmValue?: string
  onCancel: () => void
}

/**
 * Hộp thoại xác nhận hành động không hoàn tác (role="alertdialog"), mở chồng lên hộp thoại khác.
 * <dialog> gốc + showModal(): bẫy focus, Esc = Hủy. Render = mở, gỡ khỏi cây = đóng.
 * Nút xác nhận là `type="submit"` để chạy action của form bao ngoài.
 */
export function ConfirmDialog({ title, children, confirmLabel, pending = false, confirmName, confirmValue, onCancel }: Props) {
  const titleId = useId()
  const bodyId = useId()
  const openOnMount = (dialog: HTMLDialogElement | null) => {
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }

  return (
    <dialog
      ref={openOnMount}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!pending) onCancel()
      }}
      onClick={(e) => {
        // Không để cú bấm lan lên hộp thoại cha (bấm nền của cha = đóng cha)
        e.stopPropagation()
        if (e.target === e.currentTarget && !pending) onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-gray-200 bg-surface p-5 text-gray-900 shadow-xl backdrop:bg-black/60"
    >
      <h2 id={titleId} className="font-semibold">
        {title}
      </h2>
      <div id={bodyId} className="mt-2 space-y-2 text-sm text-gray-600">
        {children}
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <button
          type="submit"
          {...(confirmName ? { name: confirmName } : {})}
          {...(confirmValue ? { value: confirmValue } : {})}
          disabled={pending}
          className={`rounded bg-expense px-4 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          {pending ? 'Đang xóa…' : confirmLabel}
        </button>
        <button
          type="button"
          // Mở lên là focus vào Hủy: Enter nhầm không xóa
          autoFocus
          onClick={onCancel}
          disabled={pending}
          className={`rounded border border-gray-300 px-4 py-2 font-medium hover:bg-gray-100 disabled:opacity-50 ${colorTransition} ${focusRing}`}
        >
          Hủy
        </button>
      </div>
    </dialog>
  )
}
