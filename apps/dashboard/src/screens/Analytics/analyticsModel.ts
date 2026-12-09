import type { DailyRow, ReferrerRow } from '../../lib/analytics';

export type Summary = {
  days: number;
  totals: { views: number; sessions: number; avg_session_sec: number; avg_view_sec: number; bounce_rate: number };
  daily: DailyRow[];
  pages: PageRow[];
  leave_buckets: { ord: number; views: number }[];
  referrers: ReferrerRow[];
  devices: DeviceRow[];
};
export type PageRow = { path: string; views: number; avg_sec: number; exits: number; exit_rate: number; bounces: number };
export type DeviceRow = { device: string; sessions: number };

export const RANGES = [7, 30, 90];
export const BUCKETS = ['Dưới 10 giây', '10–30 giây', '30–60 giây', '1–3 phút', 'Trên 3 phút'];
export const DEVICES: Record<string, string> = { mobile: 'Điện thoại', tablet: 'Máy tính bảng', desktop: 'Máy tính' };
/** Số đã là phần trăm (bounce_rate, exit_rate từ SQL) — không nhân 100 nữa. */
export const pctNum = (n: number) => `${Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
