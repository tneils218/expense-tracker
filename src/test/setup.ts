import '@testing-library/jest-dom/vitest'

// jsdom không cài đặt scrollTo (Link gọi khi chuyển trang)
window.scrollTo = () => {}

// jsdom chưa có <dialog>.showModal()/close() → bản tối giản: bật/tắt thuộc tính open
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
  this.dispatchEvent(new Event('close'))
}

afterEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})
