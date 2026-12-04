import { Link } from '../components/Link'
import { ROUTES } from '../lib/routes'
import { focusRing } from '../lib/styles'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <title>Không tìm thấy trang · Quản lý chi tiêu</title>
      <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="text-gray-600">
        Đường dẫn này không tồn tại.{' '}
        <Link href={ROUTES.dashboard} className={`rounded font-medium text-accent hover:underline ${focusRing}`}>
          Về trang Tổng quan
        </Link>
      </p>
    </div>
  )
}
