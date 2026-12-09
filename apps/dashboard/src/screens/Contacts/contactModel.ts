import type { ThreadStatus } from '../../api/contactsApi';

export const MAX_REPLY = 2000;
export const STATUS_LABEL: Record<ThreadStatus, string> = { moi: 'Mới', 'dang-xu-ly': 'Đang xử lý', xong: 'Đã xong' };
export const STATUS_BADGE: Record<ThreadStatus, string> = { moi: 'badge-brand', 'dang-xu-ly': 'badge-blue', xong: 'badge-green' };
export type Filter = 'all' | 'unread' | 'open' | 'done';
export const FILTERS: [Filter, string][] = [['all', 'Tất cả'], ['unread', 'Chưa đọc'], ['open', 'Đang mở'], ['done', 'Đã xong']];

const rtf = new Intl.RelativeTimeFormat('vi-VN', { numeric: 'auto' });
export const relTime = (iso: string): string => {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (Math.abs(mins) < 1) return 'vừa xong';
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  if (Math.abs(mins) < 1440) return rtf.format(Math.round(mins / 60), 'hour');
  if (Math.abs(mins) < 43200) return rtf.format(Math.round(mins / 1440), 'day');
  return new Date(iso).toLocaleDateString('vi-VN');
};
export const fullTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

/** Phân loại chuỗi liên hệ: email / số điện thoại VN / khác. */
export const parseContact = (raw: string): { email?: string; phone?: string } => {
  const s = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { email: s };
  const digits = s.replace(/[\s.\-()]/g, '');
  if (/^(\+84|84|0)\d{9,10}$/.test(digits)) return { phone: digits.startsWith('+84') ? '0' + digits.slice(3) : digits.startsWith('84') ? '0' + digits.slice(2) : digits };
  return {};
};
