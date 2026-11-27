import { t } from './i18n.js'

/* Chỉ báo đang tải toàn trang: đếm fetch + chunk trang đang chờ.
   Thanh mảnh trên đỉnh hiện sau 150ms (không nháy với phản hồi nhanh), thêm nhãn "Đang tải…" sau 600ms.
   Tải ngầm thì bỏ qua: fetch(url, { priority: 'low' }). */
let count = 0
let root
let barTimer
let pillTimer

const setState = (state) => {
  if (!root) return
  root.dataset.state = state
  root.lastChild.textContent = state === 'pill' ? t('Đang tải…') : ''
}

const update = (delta) => {
  count += delta
  if (count > 0) {
    if (barTimer || root?.dataset.state) return
    barTimer = setTimeout(() => setState('bar'), 150)
    pillTimer = setTimeout(() => setState('pill'), 600)
  } else {
    clearTimeout(barTimer)
    clearTimeout(pillTimer)
    barTimer = pillTimer = 0
    setState('')
  }
}

/** Đếm một promise đang chờ (vd. import() chunk trang); trả lại chính promise đó. */
export function trackLoad(promise) {
  update(1)
  const done = () => update(-1)
  promise.then(done, done)
  return promise
}

export function installLoadingIndicator() {
  root = document.createElement('div')
  root.className = 'net-load'
  root.setAttribute('aria-live', 'polite')
  root.innerHTML = '<span class="net-load__bar"></span><span class="net-load__pill"></span>'
  document.body.append(root)
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (input, init) =>
    init?.priority === 'low' ? nativeFetch(input, init) : trackLoad(nativeFetch(input, init))
}
