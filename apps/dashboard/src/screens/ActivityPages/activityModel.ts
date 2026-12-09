import { SITE_SECTIONS, type SiteRecord } from '@btnsg/shared';

const SPECS = SITE_SECTIONS.find((sec) => sec.key === 'schedule')?.fields ?? [];
export const spec = (name: string) => SPECS.find((f) => f.name === name);
const LINES = ['prayerTeam', 'prayerMembers', 'galleryTags'];

export const has = (v: unknown) => (Array.isArray(v) ? v.some((x) => String(x).trim()) : String(v ?? '').trim() !== '');
export const str = (v: unknown) => String(v ?? '');
export const whenOf = (rec: SiteRecord) => [str(rec.day), str(rec.time)].filter(Boolean).join(' · ');

/** Gọn ô "mỗi dòng một mục" (bỏ dòng trống) — chỉ đụng các trường trang riêng. */
export const normalize = (rec: SiteRecord): SiteRecord => {
  const next = { ...rec };
  for (const k of LINES) {
    if (Array.isArray(next[k])) next[k] = (next[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean);
  }
  return next;
};
