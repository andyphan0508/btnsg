/**
 * Đường dẫn bài viết theo tiêu đề: "Khoe về thập tự giá" → /tinh-nguyen/khoe-ve-thap-tu-gia.
 * Giống hệt slugify của packages/shared (copy vì hàm API chạy JS thuần, không đọc được .ts).
 */
export const slugify = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const SLUG = /^[a-z0-9-]{1,80}$/;

/**
 * Tìm id bài đã công khai có slug tiêu đề trùng `slug` (bài mới nhất thắng nếu trùng tên).
 * ponytail: quét danh sách tiêu đề mỗi lần (vài trăm bài là nhẹ, có CDN cache); nhiều bài hơn thì thêm cột slug.
 */
export const findPostIdBySlug = async (read, slug) => {
  const res = await read('posts?select=id,title&published=is.true&order=date.desc.nullslast,created_at.desc');
  if (!res.ok) return null;
  const rows = await res.json();
  return rows.find((row) => slugify(row.title) === slug)?.id ?? null;
};
