import type { SiteRecord } from '@btnsg/shared';
import { LANDING_URL } from '../../api/siteContentApi';
import { PUBLIC_LANDING_URL } from '../../components/FacebookShareModal';
import { todayIsoDate } from '../../utils/format';

export const VIDEO_CATEGORIES = [
  'Sinh hoạt & Thông công',
  'Thờ phượng & Ngợi khen',
  'Lời chứng & Chia sẻ',
  'Bài giảng & Bồi linh',
  'Sự kiện & Dã ngoại',
] as const;

export type VideoItem = {
  id: string;
  title: string;
  url: string;
  category: string;
  date: string;
  description: string;
  featured: boolean;
  highlight: boolean;
  published: boolean;
};

// Giữ mọi ô khác của mục (vd title_en/description_en nhập ở chế độ English) — không xoá khi lưu lại.
export const normalizeVideoRow = (raw: SiteRecord, idx: number): VideoItem => ({
  ...raw,
  id: String(raw.id || `vid-${Date.now()}-${idx}`),
  title: String(raw.title || ''),
  url: String(raw.url || ''),
  category: String(raw.category || VIDEO_CATEGORIES[0]),
  date: String(raw.date || todayIsoDate()),
  description: String(raw.description || ''),
  featured: Boolean(raw.featured),
  highlight: Boolean(raw.highlight) && Boolean(raw.featured),
  published: raw.published === undefined ? true : Boolean(raw.published),
});

export const emptyVideo = (): VideoItem => ({
  id: `vid-${Date.now().toString(36)}`,
  title: '',
  url: '',
  category: VIDEO_CATEGORIES[0],
  date: todayIsoDate(),
  description: '',
  featured: false,
  highlight: false,
  published: true,
});

/** Trang chi tiết video trên web. */
export const videoPageUrl = (id: string) => `${(LANDING_URL || PUBLIC_LANDING_URL).replace(/\/$/, '')}/video/${id}`;

export const IFRAME_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
