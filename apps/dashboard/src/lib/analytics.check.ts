// Tự kiểm tra thống kê truy cập: npx tsx apps/dashboard/src/lib/analytics.check.ts
import assert from 'node:assert/strict';
import { fillDays, formatDuration, groupReferrers, pageName } from './analytics';

const filled = fillDays([{ day: '2026-12-01', views: 5, sessions: 2 }], 4, '2026-12-02');
assert.deepEqual(
  filled.map((r) => r.day),
  ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'],
);
assert.deepEqual(
  filled.map((r) => r.views),
  [0, 0, 5, 0],
);

const refs = groupReferrers([
  { host: 'm.facebook.com', sessions: 3 },
  { host: 'l.facebook.com', sessions: 2 },
  { host: 'facebook.com', sessions: 1 },
  { host: '', sessions: 4 },
  { host: 'www.google.com.vn', sessions: 1 },
]);
assert.deepEqual(refs[0], { host: 'Facebook', sessions: 6 });
assert.ok(refs.some((r) => r.host === 'Vào thẳng / không rõ' && r.sessions === 4));
assert.ok(refs.some((r) => r.host === 'Google'));

assert.equal(formatDuration(125), '2 phút 05 giây');
assert.equal(formatDuration(45), '45 giây');

assert.equal(pageName('/tin-tuc/11111111-1111-4111-8111-111111111111'), 'Bài tin tức');
assert.equal(pageName('/'), 'Trang chủ');
assert.equal(pageName('/the/hoc-hoi'), 'Thẻ: hoc-hoi');
console.log('analytics.check OK');
