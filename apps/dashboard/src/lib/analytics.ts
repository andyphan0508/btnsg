// Hàm thuần cho màn hình Truy cập (thống kê lượt xem).

export type DailyRow = { day: string; views: number; sessions: number };
export type ReferrerRow = { host: string; sessions: number };

/** 45 -> "45 giây"; 125 -> "2 phút 05 giây"; 120 -> "2 phút". */
export const formatDuration = (secs: number): string => {
  const s = Math.max(0, Math.round(secs || 0));
  if (s < 60) return `${s} giây`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r === 0 ? `${m} phút` : `${m} phút ${String(r).padStart(2, '0')} giây`;
};

const TZ = 'Asia/Ho_Chi_Minh';
/** Ngày YYYY-MM-DD theo giờ Việt Nam (en-CA cho đúng định dạng ISO). */
export const vnDay = (d: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

/** Dải `days` ngày liên tục kết thúc ở `today` (YYYY-MM-DD); ngày thiếu = 0. */
export const fillDays = (rows: DailyRow[], days: number, today: string = vnDay(new Date())): DailyRow[] => {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const [y, m, d] = today.split('-').map(Number);
  const out: DailyRow[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10);
    out.push(byDay.get(key) ?? { day: key, views: 0, sessions: 0 });
  }
  return out;
};

/** Gom nguồn truy cập: Facebook/Google/Zalo gộp theo họ, '' = vào thẳng. Sắp giảm dần. */
export const groupReferrers = (rows: ReferrerRow[]): ReferrerRow[] => {
  const acc = new Map<string, number>();
  for (const { host, sessions } of rows) {
    const h = host.toLowerCase();
    const name =
      h === ''
        ? 'Vào thẳng / không rõ'
        : /(^|\.)(facebook|fb)\.com$|^fb\.me$/.test(h)
          ? 'Facebook'
          : /(^|\.)google\.[a-z.]+$/.test(h)
            ? 'Google'
            : /zalo/.test(h)
              ? 'Zalo'
              : host;
    acc.set(name, (acc.get(name) ?? 0) + sessions);
  }
  return [...acc].map(([host, sessions]) => ({ host, sessions })).sort((a, b) => b.sessions - a.sessions);
};

const PAGE_NAMES: Record<string, string> = {
  '/': 'Trang chủ',
  '/gioi-thieu': 'Giới thiệu',
  '/chu-de': 'Chủ đề năm',
  '/sinh-hoat': 'Sinh hoạt',
  '/muc-vu': 'Mục vụ',
  '/tin-tuc': 'Tin tức',
  '/bai-giang': 'Bài giảng',
  '/tinh-nguyen': 'Tĩnh nguyện',
  '/video': 'Video',
  '/thu-vien': 'Thư viện ảnh',
  '/lien-he': 'Liên hệ',
};

export const pageName = (path: string): string => {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (PAGE_NAMES[p]) return PAGE_NAMES[p];
  let m = p.match(/^\/the\/(.+)$/);
  if (m) return `Thẻ: ${decodeURIComponent(m[1])}`;
  m = p.match(/^\/(tin-tuc|tinh-nguyen|bai-giang)\/[^/]+$/);
  if (m) return { 'tin-tuc': 'Bài tin tức', 'tinh-nguyen': 'Bài tĩnh nguyện', 'bai-giang': 'Bài giảng (chi tiết)' }[m[1]]!;
  return p;
};
