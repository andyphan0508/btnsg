/** Chuẩn hoá link do dashboard nhập: http(s)/mailto/tel là ngoài, còn lại là đường dẫn trong site. */
export function normLink(url) {
  const s = String(url ?? "").trim();
  if (/^(https?:|mailto:|tel:)/i.test(s)) return { external: true, href: s };
  if (s.startsWith("#")) return { external: false, href: s };
  return { external: false, href: s.startsWith("/") ? s : `/${s}` };
}

/** Chỉ link http(s) mới mở tab mới; mailto:/tel: giữ nguyên tab. */
export const extProps = (href) =>
  /^https?:/i.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
