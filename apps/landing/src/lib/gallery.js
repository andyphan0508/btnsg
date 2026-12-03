import { t } from "./i18n.js";
import { sameTag, toSiteImageUrl } from '@btnsg/shared'
// Lớp lấy dữ liệu Thư viện ảnh. Nguồn chính: ảnh đăng từ dashboard (màn hình "Khoảnh khắc",
// lưu Supabase Storage, đọc qua /api/library). Chưa có ảnh nào → dùng folder Google Drive cũ qua
// Apps Script (VITE_GALLERY_SCRIPT_URL) nếu còn cấu hình → không thì dữ liệu demo (gradient).

const GALLERY_URL = import.meta.env.VITE_GALLERY_SCRIPT_URL || ''
// Production đi qua proxy có cache CDN (api/feed.js); chạy dev không có /api nên gọi thẳng Apps Script.
const GALLERY_FEED = import.meta.env.DEV ? GALLERY_URL : '/api/feed?src=gallery'
const MOMENTS_FEED = '/api/library?t=moments'
const CACHE_KEY = 'btnsg-gallery'
// Ảnh Supabase có sẵn 2 cỡ (dashboard nén trước khi upload): xin ≤ 800px → dùng bản nhỏ.
const THUMB_WIDTH = 800

const isGalleryConfigured = Boolean(GALLERY_URL)

/**
 * Link ảnh Drive theo bề rộng mong muốn (px), dạng WebP.
 * Gọi thẳng máy chủ ảnh của Google (lh3) — link drive.google.com/thumbnail cũng chuyển hướng về đây
 * nhưng tốn thêm ~1 giây mỗi ảnh; hậu tố -rw trả WebP nhẹ hơn JPEG ~30%.
 */
export function driveImage(id, width = 1200) {
  if (!id) return ''
  if (/^https?:\/\//.test(id)) return id // ảnh Supabase (bài viết mới) đã là link đầy đủ
  return `https://lh3.googleusercontent.com/d/${id}=w${width}-rw`
}

/** Link ảnh theo bề rộng hiển thị — ảnh Supabase (src/thumb) hoặc ảnh Drive (id). */
export function imageUrl(image, width = 1200) {
  if (image.src) return width <= THUMB_WIDTH ? image.thumb : image.src
  return driveImage(image.id, width)
}

/**
 * Thuộc tính <img> kèm srcSet (bản nhỏ 800px + bản gốc / hai cỡ Drive) để trình duyệt tự chọn
 * theo bề rộng thẻ (`sizes`) và mật độ điểm ảnh, thay vì luôn tải bản gốc khi width > 800.
 */
// Điện thoại màn dày (2–3x): bản 800px đã đủ nét cho ô ảnh ≤ ~400px — không tải bản gốc nặng gấp ~5 lần.
// Ảnh bìa tràn màn hình (sizes="100vw") giữ nguyên để không bị mờ.
const PHONE_SIZES = '(max-width: 600px) and (min-resolution: 2dppx) 45vw, '

export function imageProps(image, width = 1200, sizes) {
  const src = imageUrl(image, width)
  if (!sizes || width <= THUMB_WIDTH) return { src }
  if (sizes !== '100vw') sizes = PHONE_SIZES + sizes
  if (image.src) {
    const { w, h, thumb } = image
    if (!thumb || thumb === image.src || !w || !h || Math.max(w, h) <= THUMB_WIDTH) return { src }
    const tw = Math.round((w * THUMB_WIDTH) / Math.max(w, h))
    return { src, srcSet: `${thumb} ${tw}w, ${image.src} ${w}w`, sizes }
  }
  if (!image.id) return { src }
  return { src, srcSet: `${driveImage(image.id, THUMB_WIDTH)} ${THUMB_WIDTH}w, ${driveImage(image.id, 1600)} 1600w`, sizes }
}

/* ---------- API công khai ---------- */

const getJson = (url) =>
  fetch(url)
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)

async function fetchJson(url) {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok) throw new Error(t('Không gọi được Apps Script (HTTP {status}).', { status: response.status }))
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

function readCache() {
  try {
    const images = JSON.parse(localStorage.getItem(CACHE_KEY))
    return Array.isArray(images) && images.length > 0 ? images : null
  } catch {
    return null
  }
}

function writeCache(images) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(images))
  } catch {
    // localStorage đầy/bị chặn → chỉ mất tối ưu lần sau.
  }
}

/** Toàn bộ ảnh của thư viện (bản mới nhất từ máy chủ). */
async function fetchImages() {
  // index.html đã bắt đầu tải danh sách từ lúc mở trang — dùng luôn kết quả đó (chỉ một lần).
  const early = window.__momentsFeed
  window.__momentsFeed = null
  const data = (early && (await early)) || (await getJson(MOMENTS_FEED))
  let images = Array.isArray(data?.images) ? data.images : []
  if (images.length === 0 && isGalleryConfigured) {
    const drive = await fetchJson(GALLERY_FEED)
    images = Array.isArray(drive.images) ? drive.images : []
  }
  writeCache(images)
  return images
}

/* ---------- Cache dùng chung + chọn ảnh theo trang ---------- */

let imagesPromise = null
const FRESH_WAIT_MS = 1200

/**
 * Tải danh sách ảnh một lần cho cả phiên, các trang dùng chung.
 * (Chuyển trang không gọi lại Apps Script.)
 */
export function loadImages() {
  if (!imagesPromise) {
    // Ưu tiên bản mới (CDN trả trong ~0,1 giây) để ảnh vừa đăng hiện ngay; mạng chậm quá
    // FRESH_WAIT_MS mới vẽ bằng danh sách đã lưu, bản mới dùng cho lần sau
    // (không thay ảnh đang hiển thị giữa chừng).
    const cached = readCache()
    const fresh = fetchImages()
    imagesPromise = cached
      ? Promise.race([fresh, new Promise((resolve) => setTimeout(() => resolve(cached), FRESH_WAIT_MS))]).catch(
          () => cached,
        )
      : fresh
    fresh.catch(() => {
      if (!cached) imagesPromise = null // cho phép thử lại ở lần sau
    })
  }
  return imagesPromise
}

/** Ảnh mang tag (so khớp NFC, không phân biệt hoa thường — giống dashboard). */
export function withTag(images, tag) {
  if (!tag) return []
  return (images || []).filter((image) => (image.tags || []).some((t) => sameTag(t, tag)))
}

/**
 * Ảnh cho từng thẻ (mục vụ, lịch tuần…): ảnh riêng đặt ở dashboard → ảnh mới nhất mang tag của thẻ
 * → (nếu fallback) ảnh rải đều theo seed. Không có ảnh nào → null (thẻ tự vẽ nền gradient).
 */
export function cardImages(items, images, { seed = '', fallback = true } = {}) {
  const spread = fallback ? pickImages(images, seed, items.length) : []
  return items.map((item, i) => {
    const own = toSiteImageUrl(item.image, 1600)
    if (own) return { id: `card-${seed}-${i}`, src: own, thumb: own, name: item.title || item.what || '' }
    return withTag(images, item.tag)[0] || spread[i] || null
  })
}

/** Băm chuỗi → số, để mỗi trang luôn nhận cùng một ảnh (không nhảy loạn khi re-render). */
function hashSeed(seed) {
  let h = 0
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0
  }
  return h
}

/** Chọn 1 ảnh ổn định theo seed (thường là đường dẫn trang). */
export function pickImage(images, seed, offset = 0) {
  if (!images || images.length === 0) return null
  return images[(hashSeed(seed) + offset) % images.length]
}

/** Chọn n ảnh liên tiếp, không trùng, bắt đầu từ vị trí theo seed. */
export function pickImages(images, seed, count) {
  if (!images || images.length === 0) return []
  const start = hashSeed(seed) % images.length
  const total = Math.min(count, images.length)
  return Array.from({ length: total }, (_, i) => images[(start + i) % images.length])
}

/** Nhãn tuần ISO theo ngôn ngữ đang chọn (info lấy từ getIsoWeekInfo). */
export function weekLabel(info) {
  if (!info) return ''
  const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  return t('Tuần {week} · {year} ({from} – {to})', {
    week: info.week,
    year: info.year,
    from: dm(info.startDate),
    to: dm(info.endDate),
  })
}
