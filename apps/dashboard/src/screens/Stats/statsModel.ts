export type Counts = Record<
  | 'news_published' | 'news_draft' | 'devotion_published' | 'devotion_draft' | 'sermons' | 'moments'
  | 'push_subscribers' | 'push_sent' | 'contact_threads' | 'contact_unread' | 'contact_open' | 'contact_messages' | 'contact_replies',
  number
>;
export type AdminUsage = { db_bytes: number; storage: Record<string, { bytes: number; objects: number }>; counts: Counts };

const MB = 1024 * 1024;
const GB = 1024 * MB;
export const DB_LIMIT = 500 * MB;
export const SUPABASE_STORAGE_LIMIT = GB;
/** Cùng ngưỡng với Worker R2: cảnh báo 80%, dừng tải lên 95%. Supabase dùng chung mốc để dễ đọc. */
const WARN = 0.8;
const STOP = 0.95;

export const fmt = (bytes: number) =>
  bytes >= GB ? `${(bytes / GB).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} GB` : `${(bytes / MB).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;

export type Level = 'ok' | 'warn' | 'stop';
export const levelOf = (ratio: number): Level => (ratio >= STOP ? 'stop' : ratio >= WARN ? 'warn' : 'ok');
export const worst = (levels: Level[]): Level => (levels.includes('stop') ? 'stop' : levels.includes('warn') ? 'warn' : 'ok');
export const BADGE: Record<Level, { label: string; className: string }> = {
  ok: { label: 'Bình thường', className: 'badge-green' },
  warn: { label: 'Sắp đầy', className: 'badge-amber' },
  stop: { label: 'Đã chặn tải lên', className: 'badge-red' },
};
