import { t } from "./i18n.js";
// Helper gọi Google Apps Script Webhook để gửi lời nhắn tới banthanhniensaigon@gmail.com

const CONTACT_URL = import.meta.env.VITE_CONTACT_SCRIPT_URL || ''

/** Nút "Nhắn tin cho Ban" ở bất kỳ đâu → mở panel kết nối của ContactFab. */
export const CONTACT_OPEN_EVENT = 'contact:open'
export const openContactPanel = () => window.dispatchEvent(new Event(CONTACT_OPEN_EVENT))

/**
 * Gửi lời nhắn / đăng ký tham gia tới email Ban Thanh Niên
 * @param {{ name: string, contact: string, message: string }} payload
 */
export async function sendContactMessage(payload) {
  if (!CONTACT_URL) {
    // Mô phỏng thành công khi chưa dán VITE_CONTACT_SCRIPT_URL
    await new Promise((resolve) => setTimeout(resolve, 800))
    return { ok: true, demo: true, message: t('Đã nhận lời nhắn mẫu (Chưa dán VITE_CONTACT_SCRIPT_URL).') }
  }

  // Dùng Content-Type text/plain để tránh CORS preflight với Apps Script
  const response = await fetch(CONTACT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  })

  if (!response.ok) {
    throw new Error(t('Không kết nối được với máy chủ (HTTP {status}).', { status: response.status }))
  }

  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(t('Máy chủ phản hồi không đúng định dạng JSON.'))
  }

  if (data && !data.ok) {
    throw new Error(data.error || t('Gửi tin nhắn không thành công.'))
  }

  return data
}

// ---------- Hội thoại 2 chiều (/api/contact) ----------
// Trình duyệt giữ một mã bí mật; server chỉ lưu sha256 của nó. Xoá mã = bắt đầu cuộc mới.
const TOKEN_KEY = 'btnsg-contact-token'
const THREAD_KEY = 'btnsg-contact-thread'

const store = {
  get: (key) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value)
    } catch {
      // localStorage bị chặn → hội thoại chỉ sống trong phiên này
    }
  },
  del: (key) => {
    try {
      localStorage.removeItem(key)
    } catch {
      // bỏ qua
    }
  },
}

export const hasContactToken = () => /^[0-9a-f-]{64,100}$/i.test(store.get(TOKEN_KEY) || '')

const ensureToken = () => {
  if (hasContactToken()) return store.get(TOKEN_KEY)
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '')
  store.set(TOKEN_KEY, token)
  return token
}

/** Cuộc trò chuyện đã lưu lần trước (để vẽ ngay, rồi làm mới từ server). */
export const getCachedThread = () => {
  try {
    return JSON.parse(store.get(THREAD_KEY) || 'null')
  } catch {
    return null
  }
}

export const hasStoredThread = () => hasContactToken() && Boolean(getCachedThread())

export const resetContactThread = () => {
  store.del(TOKEN_KEY)
  store.del(THREAD_KEY)
}

const callApi = async (body) => {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const err = new Error(data.error || t('Gửi không thành công. Vui lòng thử lại sau.'))
    err.status = response.status
    throw err
  }
  return data
}

const remember = (thread) => {
  if (thread) store.set(THREAD_KEY, JSON.stringify(thread))
  else store.del(THREAD_KEY)
  return thread
}

/** Lấy cuộc trò chuyện từ server (null nếu chưa có / chưa bật hộp thư). Không bao giờ ném lỗi. */
export async function readThread() {
  if (!hasContactToken()) return null
  try {
    const data = await callApi({ action: 'read', token: store.get(TOKEN_KEY) })
    return remember(data.thread)
  } catch {
    return getCachedThread()
  }
}

/**
 * Gửi lời nhắn: lưu vào hộp thư (để Ban trả lời tại web) + báo email cho Ban.
 * Hộp thư chưa sẵn sàng / mất mạng → chỉ gửi email như cũ, không mất tin.
 * @returns {{ mode: 'thread', thread } | { mode: 'email' }}
 */
export async function sendThreadMessage({ name, contact, message, website = '' }) {
  const alert = { name, contact, message }
  try {
    const data = await callApi({ action: 'send', token: ensureToken(), name, contact, message, website })
    if (website) return { mode: 'thread', thread: null } // bot điền ô ẩn: giả vờ thành công
    remember(data.thread)
    sendContactMessage({ name: data.thread?.name || name, contact: data.thread?.contact || contact, message }).catch(() => {})
    return { mode: 'thread', thread: data.thread }
  } catch (err) {
    // 400 / 429: lỗi của người dùng → báo lại. Còn lại (503, 5xx, mất mạng) → đường email cũ.
    if (err.status === 400 || err.status === 429) throw err
    await sendContactMessage(alert)
    return { mode: 'email' }
  }
}
