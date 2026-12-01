// Danh sách route mặc định gắn với App.jsx. Dashboard (content.navItems) có thể ẩn/đổi tên/sắp xếp lại;
// Nav, Footer và BottomNav đều đọc navItems và chỉ dùng các mảng dưới đây khi navItems trống.

/** Điều hướng chính — mỗi mục là một trang riêng (routing, không cuộn trong trang). */
export const nav = [
  { to: "/gioi-thieu", label: "Giới thiệu" },
  { to: "/chu-de", label: "Chủ đề năm" },
  { to: "/sinh-hoat", label: "Sinh hoạt" },
  { to: "/muc-vu", label: "Mục vụ" },
  { to: "/tin-tuc", label: "Tin tức", group: "Bài đọc" },
  { to: "/bai-giang", label: "Bài giảng", group: "Bài đọc" },
  { to: "/tinh-nguyen", label: "Tĩnh nguyện", group: "Bài đọc" },
  { to: "/video", label: "Video" },
  { to: "/thu-vien", label: "Thư viện ảnh" },
  { to: "/lien-he", label: "Liên hệ" },
];

/**
 * 4 mục cố định trên thanh điều hướng dưới (mobile) — logo tròn chèn ở giữa
 * (2 mục trái, 2 mục phải). Các mục còn lại nằm trong sheet mở từ logo.
 */
export const bottomNav = [
  { to: "/", label: "Trang chủ", icon: "home" },
  { to: "/sinh-hoat", label: "Sinh hoạt", icon: "calendar" },
  { to: "/tin-tuc", label: "Tin tức", icon: "news" },
  { to: "/thu-vien", label: "Thư viện", icon: "image" },
];

/** Các mục hiện trong sheet khi bấm logo ở bottom nav. */
export const sheetNav = [
  { to: "/gioi-thieu", label: "Giới thiệu", desc: "Lịch sử & con số của Ban" },
  { to: "/chu-de", label: "Chủ đề năm", desc: "Câu gốc và định hướng năm nay" },
  { to: "/muc-vu", label: "Mục vụ", desc: "Các mảng phục vụ thường niên" },
  { to: "/bai-giang", label: "Bài giảng", desc: "Bài giảng đã chia sẻ tại Ban" },
  { to: "/tinh-nguyen", label: "Tĩnh nguyện", desc: "Lời Chúa mỗi ngày để đọc chậm và cầu nguyện" },
  { to: "/video", label: "Video", desc: "Thờ phượng, lời chứng & sinh hoạt" },
  { to: "/lien-he", label: "Liên hệ", desc: "Địa chỉ, bản đồ, kết nối" },
  { to: "/dang-hien", label: "Dâng hiến", desc: "Chuyển khoản & mã QR" },
];

/** Gộp các mục cùng `group` thành một nhóm đặt tại vị trí mục đầu tiên: [{ group: '' | 'Bài đọc', items }]. */
export function groupNav(items) {
  const entries = [];
  for (const item of items) {
    const group = String(item.group || "").trim();
    const found = group && entries.find((e) => e.group === group);
    if (found) found.items.push(item);
    else entries.push({ group, items: [item] });
  }
  return entries;
}

/**
 * Thay mục "/sinh-hoat" bằng nhóm "Hoạt động" (hoặc `group` đã đặt cho mục đó): "Lịch sinh hoạt" + từng hoạt động.
 * activities: [{ path, what, desc? }]. Không có hoạt động nào → giữ nguyên.
 */
export function expandActivities(items, activities) {
  if (!activities.length) return items;
  return items.flatMap((item) => {
    if (item.to !== "/sinh-hoat") return [item];
    const group = String(item.group || "").trim() || "Hoạt động";
    return [
      { ...item, label: "Lịch sinh hoạt", group },
      ...activities.map((a) => ({ to: a.path, label: a.what, desc: a.desc, group })),
    ];
  });
}
