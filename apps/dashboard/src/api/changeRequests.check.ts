// Chạy: cd apps/dashboard && npx tsx src/api/changeRequests.check.ts
import assert from 'node:assert/strict';
import { overlayRows } from './changeOverlay';
import type { ChangeRequest } from './changeRequests';

const req = (p: Partial<ChangeRequest>): ChangeRequest => ({
  id: 'r', table: 'posts', op: 'update', rowId: '', payload: {}, before: null, summary: '', status: 'pending',
  reviewNote: '', authorId: 'u', authorName: '', reviewedBy: '', reviewedAt: null, createdAt: '', updatedAt: '', ...p,
});

const rows: Record<string, unknown>[] = [{ id: 'a', title: 'Cũ' }, { id: 'b', title: 'Giữ nguyên' }];
const out = overlayRows(rows, [
  req({ op: 'update', rowId: 'a', payload: { title: 'Mới' } }),
  req({ op: 'insert', rowId: 'c', payload: { id: 'c', title: 'Bài mới' }, status: 'returned', reviewNote: 'Sửa ảnh bìa' }),
  req({ op: 'delete', rowId: 'b' }),
]);
// Bài mới lên đầu (kèm nhận xét khi bị trả lại), bài sửa hiện bản đang chờ, yêu cầu xoá không ẩn bài.
assert.deepEqual(out.map((r) => r.id), ['c', 'a', 'b']);
assert.equal(out[0].review_note, 'Sửa ảnh bìa');
assert.equal(out[0].pending, false);
assert.equal(out[1].title, 'Mới');
assert.equal(out[1].pending, true);
assert.equal(out[2].title, 'Giữ nguyên');
assert.equal('pending' in out[2], false);
assert.deepEqual(overlayRows(rows, []), rows);
console.log('changeRequests.check: OK');
