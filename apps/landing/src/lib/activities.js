import { activitySlugs } from "@btnsg/shared";
import { content } from "./siteContent.js";

/** Lịch tuần kèm slug + đường dẫn trang chi tiết (cùng thứ tự với content.schedule; slug do activitySlugs cấp). */
export function activityList() {
  const items = content.schedule || [];
  const slugs = activitySlugs(items);
  return items.map((item, i) => ({ ...item, slug: slugs[i], path: `/sinh-hoat/${slugs[i]}` }));
}

export const findActivity = (slug) => activityList().find((a) => a.slug === slug);
