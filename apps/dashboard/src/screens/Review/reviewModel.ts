import type { ChangeRequest } from '../../api/changeRequests';

type Json = Record<string, unknown>;

export const OP_LABEL: Record<ChangeRequest['op'], string> = { insert: 'Thêm mới', update: 'Sửa', delete: 'Xoá', send: 'Gửi thông báo' };
export const STATUS: Record<ChangeRequest['status'], { label: string; cls: string }> = {
  pending: { label: 'Chờ duyệt', cls: 'badge-amber' },
  returned: { label: 'Bị trả lại', cls: 'badge-red' },
  approved: { label: 'Đã duyệt', cls: 'badge-green' },
};
export const FIELD: Record<string, string> = {
  title: 'Tiêu đề',
  content: 'Nội dung',
  description: 'Mô tả',
  cover: 'Ảnh bìa',
  date: 'Ngày',
  published: 'Công khai',
  category: 'Chuyên mục',
  tags: 'Tag',
  scripture: 'Câu Kinh Thánh',
  images: 'Ảnh trong bài',
  album: 'Album',
  caption: 'Chú thích',
  taken_on: 'Ngày chụp',
  program_title: 'Chương trình',
  body: 'Nội dung',
  url: 'Liên kết',
  speaker: 'Người giảng',
  audio_url: 'File ghi âm',
  videos: 'Danh sách video',
};
export const HIDDEN = new Set(['id', 'created_at', 'updated_at', 'author_id', 'author_name', 'path', 'thumb_path', 'width', 'height', 'bytes', 'program_id']);

/** Tên phần nội dung: Tin tức / Tĩnh nguyện / Ảnh / … */
export const areaOf = (c: ChangeRequest): string => {
  const row = { ...(c.before ?? {}), ...c.payload } as Json;
  if (c.table === 'posts') return row.category === 'tinh-nguyen' ? 'Tĩnh nguyện' : 'Tin tức';
  if (c.table === 'moments') return 'Ảnh';
  if (c.table === 'notes') return 'Bài giảng';
  if (c.table === 'programs') return 'Chương trình tuần';
  if (c.table === 'push') return 'Thông báo đẩy';
  return 'videos' in c.payload ? 'Video' : 'Trang web';
};

/** Nơi người gửi mở lại để sửa. */
export const editPath = (c: ChangeRequest): string => {
  const row = { ...(c.before ?? {}), ...c.payload } as Json;
  if (c.table === 'posts') return row.category === 'tinh-nguyen' ? '/tinh-nguyen-bai' : '/dang-bai';
  if (c.table === 'moments') return '/khoanh-khac';
  if (c.table === 'notes') return '/so-ghi-chep';
  if (c.table === 'programs') return c.op === 'delete' ? '/chuong-trinh' : `/chuong-trinh/${c.rowId}`;
  if (c.table === 'push') return '/thong-bao-day';
  return 'videos' in c.payload ? '/video' : '/website';
};

export const show = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (typeof value === 'string') {
    const text = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return text.length > 400 ? `${text.slice(0, 400)}…` : text || '—';
  }
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === 'string')) return value.join(', ') || '—';
    const titles = value.map((v) => (v as Json)?.title ?? (v as Json)?.name).filter(Boolean);
    return titles.length ? `${value.length} mục: ${titles.join(' · ')}` : `${value.length} mục`;
  }
  const json = JSON.stringify(value);
  return json.length > 400 ? `${json.slice(0, 400)}…` : json;
};

export const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

/** Gộp các yêu cầu liền nhau cùng người, cùng loại (VD tải 30 ảnh) để duyệt một lần. */
export const groupOf = (list: ChangeRequest[]): ChangeRequest[][] => {
  const groups: ChangeRequest[][] = [];
  for (const c of list) {
    const last = groups[groups.length - 1]?.[0];
    const near = last && Math.abs(Date.parse(c.createdAt) - Date.parse(groups[groups.length - 1].slice(-1)[0].createdAt)) < 30 * 60_000;
    if (last && near && c.table === 'moments' && last.table === c.table && last.op === c.op && last.authorId === c.authorId) {
      groups[groups.length - 1].push(c);
    } else groups.push([c]);
  }
  return groups;
};
