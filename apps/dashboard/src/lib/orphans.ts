// Tìm file trong kho R2 không còn được dòng dữ liệu nào nhắc tới (để dọn). Hàm thuần — kiểm tra bằng orphans.check.ts.

export type StoredFile = { key: string; size: number; uploaded: string };

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
// Cùng các kiểu tên file với FILE_KINDS trong workers/images/src/index.js.
const KEY_RE = new RegExp(
  `(?:posts/${UUID}/${UUID}|site/${UUID}|(?:\\d{4}-\\d{2}-\\d{2}|khac)/${UUID}(?:-thumb)?)\\.(?:webp|jpg)|audio/${UUID}\\.(?:mp3|m4a|ogg|opus)`,
  'gi',
);

/** Mọi key kho ảnh xuất hiện trong chuỗi (link R2, link Supabase, hay path trần; có/không mã hoá %2F). */
export const extractKeys = (text: string): string[] =>
  (text.replace(/%2f/gi, '/').match(KEY_RE) ?? []).map((key) => key.toLowerCase());

const DAY_MS = 24 * 60 * 60 * 1000;

/** File chưa ai nhắc tới và tải lên đã quá 24h (tránh xoá ảnh vừa tải mà chưa kịp lưu bài). Ảnh -thumb được giữ theo ảnh gốc. */
export const findOrphans = (files: StoredFile[], referenced: Set<string>, now: number = Date.now()): StoredFile[] =>
  files.filter(
    (file) =>
      !referenced.has(file.key) &&
      !referenced.has(file.key.replace(/-thumb(\.\w+)$/, '$1')) &&
      now - new Date(file.uploaded).getTime() >= DAY_MS,
  );
