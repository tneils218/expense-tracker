// Chuỗi class Tailwind dùng lại giữa các component (file component chỉ được export component).

/** Vòng focus khi dùng bàn phím */
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

/** Input / select / date — kiểu nằm ở lớp `.field` (src/index.css), focus đã có sẵn trong đó */
export const controlClass = 'field'

/** Input / select nằm trong <label> của form */
export const fieldClass = `mt-1 w-full ${controlClass}`

/** Hiệu ứng chuyển màu, tắt khi người dùng bật giảm chuyển động */
export const colorTransition = 'transition-colors motion-reduce:transition-none'
