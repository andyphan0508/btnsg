// Tách riêng (không kéo theo Supabase) để changeRequests.check.ts chạy được bằng tsx.
import type { ChangeRequest } from './changeRequests';

type Json = Record<string, unknown>;

/**
 * Ghép yêu cầu chưa duyệt của mình vào danh sách: bài sửa hiện bản đang chờ, bài mới hiện lên đầu.
 * Thêm cột pending / review_note để màn hình hiện nhãn "Chờ duyệt" / "Bị trả lại".
 */
export const overlayRows = <R extends Json>(rows: R[], changes: ChangeRequest[], pk = 'id'): R[] => {
  const mark = (c: ChangeRequest) => ({ pending: c.status === 'pending', review_note: c.status === 'returned' ? c.reviewNote : '' });
  const out = rows.map((row) => {
    const c = changes.find((x) => x.op === 'update' && x.rowId === String(row[pk]));
    return c ? ({ ...row, ...c.payload, ...mark(c) } as R) : row;
  });
  const added = changes.filter((c) => c.op === 'insert').map((c) => ({ ...c.payload, ...mark(c) }) as unknown as R);
  return [...added, ...out];
};
