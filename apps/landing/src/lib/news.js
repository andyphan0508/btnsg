// Lớp lấy dữ liệu Tin tức. Nguồn chính: bài đăng từ dashboard (bảng posts trên Supabase, đọc qua
// /api/library?t=posts). Bài cũ trên Google Drive (Apps Script, VITE_NEWS_SCRIPT_URL) vẫn được gộp
// vào danh sách để không mất bài. Không có nguồn nào → dữ liệu demo.

import { getLang, t } from './i18n.js'

const NEWS_URL = import.meta.env.VITE_NEWS_SCRIPT_URL || ''
// Production đi qua proxy có cache CDN (api/feed.js); chạy dev không có /api nên gọi thẳng Apps Script.
const NEWS_FEED = import.meta.env.DEV ? NEWS_URL : '/api/feed?src=news'

export const isNewsConfigured = Boolean(NEWS_URL)
const POSTS_FEED = '/api/library?t=posts'
/** Chuyên mục bài viết: khoá ↔ đường dẫn trang. Bài thiếu category (API cũ, bài Drive) = Tin tức. */
export const CATEGORIES = {
  'tin-tuc': { path: '/tin-tuc', label: 'Tin tức' },
  'tinh-nguyen': { path: '/tinh-nguyen', label: 'Tĩnh nguyện' },
}
export const postPath = (post) => `${(CATEGORIES[post.category] || CATEGORIES['tin-tuc']).path}/${post.id}`
const withDefaults = (post) => ({ ...post, category: post.category in CATEGORIES ? post.category : 'tin-tuc', tags: post.tags || [] })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Bài Supabase có id dạng UUID; bài Drive dùng id folder Drive. */
const isLibraryPost = (postId) => UUID.test(postId)

/** /api/library trả JSON; chạy dev (không có /api) hoặc lỗi mạng → null. */
// quiet = tải ngầm: priority 'low' để thanh tiến trình toàn trang (lib/loading.js) bỏ qua.
const getLibrary = (url, quiet) =>
  fetch(url, quiet ? { priority: 'low' } : undefined)
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)

/* ---------- Cache trình duyệt (stale-while-revalidate) ----------
   Lượt xem sau hiển thị NGAY từ localStorage, rồi âm thầm fetch bản mới để cập nhật.
   Cache chỉ để vẽ nhanh — mỗi lần mở trang vẫn luôn fetch lại phía sau. */

const CACHE_PREFIX = 'btnsg-news:'

// Danh sách bài giữ ở localStorage; nội dung từng bài (nặng, tăng mãi) chỉ giữ trong phiên
// để không làm đầy localStorage của cache nội dung/ảnh trang chủ.
const storeFor = (key) => (key.startsWith('post:') ? sessionStorage : localStorage)

export function readNewsCache(key) {
  try {
    const raw = storeFor(key).getItem(CACHE_PREFIX + key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeNewsCache(key, data) {
  try {
    storeFor(key).setItem(CACHE_PREFIX + key, JSON.stringify(data))
  } catch {
    // Bộ nhớ đầy/bị chặn → bỏ qua, chỉ mất tối ưu chứ không lỗi.
  }
}

/** Ngày yyyy-mm-dd → "20 tháng 7, 2026" (tiếng Anh: "20 July 2026") cho giao diện. */
export function formatNewsDate(isoDate) {
  if (!isoDate) return ''
  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) return isoDate
  if (getLang() === 'en') {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      Date.UTC(year, month - 1, day),
    )
  }
  return `${day} tháng ${month}, ${year}`
}

/* ---------- API công khai ---------- */

// Quá thời gian này coi như URL script chết/mạng lỗi — báo lỗi thay vì treo "Đang tải" mãi.
const FETCH_TIMEOUT_MS = 15000

async function fetchJson(url, quiet) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  let response
  try {
    response = await fetch(url, { redirect: 'follow', signal: controller.signal, priority: quiet ? 'low' : 'auto' })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(
        t(
          'Máy chủ tin tức phản hồi quá lâu — kiểm tra URL Apps Script còn hoạt động không (mở URL /exec trực tiếp trên trình duyệt).',
        ),
      )
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
  }
  if (!response.ok) {
    throw new Error(
      t('Không gọi được Apps Script (HTTP {status}) — URL deployment có thể đã đổi, kiểm tra lại VITE_NEWS_SCRIPT_URL.', {
        status: response.status,
      }),
    )
  }
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    // Apps Script trả về HTML thay vì JSON → thường do deploy sai quyền truy cập.
    throw new Error(
      t('Apps Script không trả về JSON — kiểm tra deploy Web app với "Who has access: Anyone" và dùng đúng URL /exec.'),
    )
  }
  if (data && data.error) throw new Error(data.error)
  return data
}

/** Danh sách bài viết (metadata), gộp bài Supabase + bài Drive cũ (Tin tức), sắp mới → cũ. category '' = tất cả. */
export async function fetchPosts(category = '', quiet) {
  const wantsDrive = isNewsConfigured && category !== 'tinh-nguyen'
  const [library, drive] = await Promise.all([
    getLibrary(category ? `${POSTS_FEED}&cat=${category}` : POSTS_FEED, quiet),
    wantsDrive ? fetchJson(NEWS_FEED, quiet).catch((error) => ({ error })) : { posts: [] },
  ])
  const libraryPosts = Array.isArray(library?.posts) ? library.posts : []
  // Drive lỗi mà Supabase cũng không có bài → báo lỗi như trước; có bài Supabase thì vẫn hiện.
  if (drive.error && libraryPosts.length === 0) throw drive.error
  const drivePosts = Array.isArray(drive.posts) ? drive.posts : []
  // API cũ bỏ qua &cat= → lọc lại phía client.
  const posts = [...libraryPosts, ...drivePosts]
    .map(withDefaults)
    .filter((post) => !category || post.category === category)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  writeNewsCache(`list:${category || 'all'}`, posts)
  return posts
}

/** Một bài viết đầy đủ: nội dung Markdown + danh sách ảnh của bài. */
export async function fetchPost(postId, quiet) {
  if (!postId) return null
  if (isLibraryPost(postId)) {
    const data = await getLibrary(`${POSTS_FEED}&id=${postId}`, quiet)
    if (!data?.post) throw new Error(t('Không tìm thấy bài viết.'))
    const post = withDefaults(data.post)
    writeNewsCache(`post:${postId}`, post)
    return post
  }
  if (!isNewsConfigured) throw new Error(t('Không tìm thấy bài viết.'))
  const separator = NEWS_FEED.includes('?') ? '&' : '?'
  const raw = await fetchJson(`${NEWS_FEED}${separator}post=${encodeURIComponent(postId)}`, quiet)
  const post = raw && raw.id ? withDefaults(raw) : raw
  if (post && post.id) writeNewsCache(`post:${post.id}`, post)
  return post
}

/* ---------- Làm mới khi focus lại tab ---------- */

const FOCUS_REFETCH_MIN_GAP_MS = 5000

let lastFocusRefetchAt = 0

/**
 * Gắn listener: mỗi lần cửa sổ được focus lại → gọi refetch (làm mới dữ liệu ngầm).
 * Chặn gọi dồn dập trong 5 giây (focus event có thể bắn liên tiếp).
 * Trả về hàm cleanup cho useEffect.
 */
export function subscribeWindowFocus(refetch) {
  const handleWindowFocus = () => {
    const now = Date.now()
    if (now - lastFocusRefetchAt < FOCUS_REFETCH_MIN_GAP_MS) return
    lastFocusRefetchAt = now
    refetch()
  }
  window.addEventListener('focus', handleWindowFocus)
  return () => window.removeEventListener('focus', handleWindowFocus)
}

/* ---------- Prefetch khi rê chuột lên thẻ bài viết ---------- */

const prefetchedIds = new Set()

/** Tải trước bài viết (fire-and-forget) — bấm vào là bài đã nằm sẵn trong cache. */
export function prefetchPost(postId) {
  if (!postId || (!isNewsConfigured && !isLibraryPost(postId))) return
  if (prefetchedIds.has(postId)) return
  prefetchedIds.add(postId)
  fetchPost(postId, true).catch(() => {
    prefetchedIds.delete(postId) // lỗi mạng → cho phép thử lại lần rê chuột sau
  })
}
