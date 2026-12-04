import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { colorTransition, focusRing } from '../lib/styles'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * Hộp thoại sửa: <dialog> gốc mở bằng showModal() → có sẵn bẫy focus, Esc để đóng, nền mờ,
 * và phần còn lại của trang trở thành inert. Render = mở, gỡ khỏi cây = đóng.
 */
export function EditDialog({ title, onClose, children }: Props) {
  // Ref callback (React 19, có cleanup): mở ngay khi gắn vào DOM
  const openOnMount = (dialog: HTMLDialogElement | null) => {
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }

  return (
    <dialog
      ref={openOnMount}
      aria-labelledby="edit-dialog-title"
      // Esc → sự kiện cancel; chặn để React quyết định đóng (gỡ component), tránh lệch state
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Bấm vào nền mờ (chính phần tử dialog, ngoài khung nội dung) → đóng
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-gray-200 bg-surface p-0 text-gray-900 shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
        <h2 id="edit-dialog-title" className="font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className={`grid size-8 place-items-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 ${colorTransition} ${focusRing}`}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[80dvh] overflow-y-auto px-5 pt-4 pb-5">{children}</div>
    </dialog>
  )
}
