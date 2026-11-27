// Ngôn ngữ hiển thị của landing: tiếng Việt (mặc định) hoặc tiếng Anh.
// Chọn qua nút VI/EN (nhớ trong localStorage) hoặc link ?lang=en để chia sẻ bản tiếng Anh.
// Đổi ngôn ngữ không tải lại trang: siteContent.js vẽ lại nội dung, t() trả chữ theo ngôn ngữ mới.
// Bài viết / bài giảng / video do người dùng đăng giữ nguyên tiếng Việt.

// Bảng dịch (~37KB) chỉ tải khi chọn tiếng Anh → khách xem tiếng Việt không phải tải.
let translate = () => undefined;
const loadEn = () =>
  import("@btnsg/shared/translations").then((module) => {
    translate = module.translateVi;
  });
export const translateVi = (text) => translate(text);

const STORAGE_KEY = "btnsg-lang";
const listeners = new Set();

const save = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Trình duyệt chặn localStorage → chỉ nhớ trong phiên này.
  }
};

const initialLang = () => {
  const fromUrl = new URLSearchParams(window.location.search).get("lang");
  if (fromUrl === "en" || fromUrl === "vi") {
    // Khung xem trước trong dashboard không ghi đè lựa chọn ngôn ngữ của trình duyệt.
    if (window.parent === window) save(fromUrl);
    return fromUrl;
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
};

let lang = initialLang();
document.documentElement.lang = lang;

export const getLang = () => lang;

/** main.jsx chờ bảng dịch (nếu mở bằng tiếng Anh) rồi mới vẽ lần đầu. Tải hỏng (vd file cũ sau deploy)
 * → vẫn vẽ, chữ hiện tiếng Việt, thay vì trang trắng. */
export const langReady =
  lang === "en"
    ? loadEn().then(
        () => listeners.forEach((notify) => notify(lang)),
        () => {},
      )
    : Promise.resolve();

/**
 * Chữ giao diện theo ngôn ngữ đang chọn. Khoá là câu tiếng Việt; `{tên}` được điền từ vars.
 * VD: t("Hiển thị {from}–{to} trên tổng số {total} ảnh", { from: 1, to: 12, total: 40 })
 */
export function t(vi, vars) {
  const text = lang === "en" ? (translateVi(vi) ?? vi) : vi;
  return vars ? text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match)) : text;
}

export async function setLang(next) {
  if (next === lang || (next !== "vi" && next !== "en")) return;
  if (next === "en") {
    try {
      await loadEn();
    } catch {
      return; // không tải được bảng dịch → giữ tiếng Việt
    }
  }
  if (next === lang) return;
  lang = next;
  if (window.parent === window) save(next);
  document.documentElement.lang = next;
  // Bỏ ?lang= khỏi URL để link đang mở không ghim ngược lựa chọn vừa đổi.
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.delete("lang");
    window.history.replaceState(window.history.state, "", url);
  }
  listeners.forEach((notify) => notify(next));
}

export const onLangChange = (notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
