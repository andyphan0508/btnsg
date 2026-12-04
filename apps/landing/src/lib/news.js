// Lớp lấy dữ liệu Tin tức / Tĩnh nguyện: bài đăng từ dashboard (bảng posts trên Supabase, đọc qua /api/library?t=posts).

import { slugify } from '@btnsg/shared'
import { getLang, t } from './i18n.js'

const POSTS_FEED = '/api/library?t=posts'
/** Chuyên mục bài viết: khoá ↔ đường dẫn trang. Bài thiếu category (API cũ) = Tin tức. */
export const CATEGORIES = {
  'tin-tuc': { path: '/tin-tuc', label: 'Tin tức' },
  'tinh-nguyen': { path: '/tinh-nguyen', label: 'Tĩnh nguyện' },
}
/** Phần cuối đường dẫn bài: tiêu đề không dấu nối bằng '-' (bài không có tiêu đề thì dùng id). */
export const postKey = (post) => slugify(post.title) || post.id
export const postPath = (post) => `${(CATEGORIES[post.category] || CATEGORIES['tin-tuc']).path}/${postKey(post)}`
const withDefaults = (post) => ({ ...post, category: post.category in CATEGORIES ? post.category : 'tin-tuc', tags: post.tags || [] })
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[a-z0-9-]{1,80}$/
/** Tham số trên URL: id cũ (link đã chia sẻ) hoặc slug tiêu đề. */
const validKey = (key) => Boolean(key) && (UUID.test(key) || SLUG.test(key))

/** /api/library trả JSON; chạy dev (không có /api) hoặc lỗi mạng → null. */
// quiet = tải ngầm: priority 'low' để thanh tiến trình toàn trang (lib/loading.js) bỏ qua.
const getLibrary = (url, quiet) =>
  fetch(url, quiet ? { priority: 'low' } : undefined)
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)

/* ---------- Cache trình duyệt (stale-while-revalidate) ----------
   Lượt xem sau hiển thị NGAY từ localStorage, rồi âm thầm fetch bản mới để cập nhật.
   Cache chỉ để vẽ nhanh — mỗi lần mở trang vẫn luôn fetch lại phía sau. */

const CACHE_PREFIX = 'btnsg-news2:'

// Bỏ cache cũ (có bài Google Drive) của khách quay lại.
try {
  for (const store of [localStorage, sessionStorage]) {
    Object.keys(store).filter((key) => key.startsWith('btnsg-news:')).forEach((key) => store.removeItem(key))
  }
} catch {
  // Bộ nhớ bị chặn → bỏ qua.
}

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

/** Danh sách bài viết (metadata), sắp mới → cũ. category '' = tất cả. */
export async function fetchPosts(category = '', quiet) {
  const library = await getLibrary(category ? `${POSTS_FEED}&cat=${category}` : POSTS_FEED, quiet)
  // API cũ bỏ qua &cat= → lọc lại phía client.
  const posts = (Array.isArray(library?.posts) ? library.posts : [])
    .map(withDefaults)
    .filter((post) => !category || post.category === category)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  writeNewsCache(`list:${category || 'all'}`, posts)
  return posts
}

/** Một bài viết đầy đủ: nội dung + danh sách ảnh của bài. */
export async function fetchPost(postId, quiet) {
  if (!validKey(postId)) throw new Error(t('Không tìm thấy bài viết.'))
  const data = await getLibrary(`${POSTS_FEED}&${UUID.test(postId) ? 'id' : 'slug'}=${postId}`, quiet)
  if (!data?.post) throw new Error(t('Không tìm thấy bài viết.'))
  const post = withDefaults(data.post)
  writeNewsCache(`post:${postId}`, post)
  writeNewsCache(`post:${postKey(post)}`, post)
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
  if (!validKey(postId)) return
  if (prefetchedIds.has(postId)) return
  prefetchedIds.add(postId)
  fetchPost(postId, true).catch(() => {
    prefetchedIds.delete(postId) // lỗi mạng → cho phép thử lại lần rê chuột sau
  })
}
