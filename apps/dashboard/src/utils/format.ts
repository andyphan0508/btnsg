export const formatDate = (isoDate?: string): string => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
};

export const formatMoney = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount);
};

/** Ngày hôm nay theo giờ máy (YYYY-MM-DD). toISOString() là giờ UTC → trước 7h sáng VN ra ngày hôm qua. */
export const todayIsoDate = (): string => new Date().toLocaleDateString('en-CA');

export const num = (n: number): string => (n ?? 0).toLocaleString('vi-VN');

/** Tỉ lệ → %, dưới 10% giữ 1 chữ số thập phân. */
export const pct = (ratio: number): string =>
  `${(ratio * 100).toLocaleString('vi-VN', { maximumFractionDigits: ratio < 0.1 ? 1 : 0 })}%`;

/** So sánh sâu giá trị JSON (để biết phần nội dung đã đổi chưa). */
export const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
