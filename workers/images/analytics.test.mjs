// Chạy: node --test workers/images/analytics.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterOf, handleAnalytics, rangeOf, shapeGroups } from './src/analytics.js';

test('khoảng ngày và bộ lọc GraphQL', () => {
  const r = rangeOf(7, new Date('2026-12-04T00:00:00Z'));
  assert.equal(r.start, '2026-11-27T00:00:00.000Z');
  assert.equal(filterOf(r), '{ AND: [{ datetime_geq: "2026-11-27T00:00:00.000Z", datetime_leq: "2026-12-04T00:00:00.000Z" }] }');
  assert.match(filterOf(r, 'abc'), /\{ siteTag: "abc" \}/);
  // Không chèn được chữ lạ vào truy vấn.
  assert.match(filterOf(r, 'a" } bad'), /siteTag: "a\\" \} bad"/);
});

test('gom nhóm, sắp nhiều → ít, tên trống thành (không rõ)', () => {
  const rows = [
    { count: 2, sum: { visits: 1 }, dimensions: { countryName: 'VN' } },
    { count: 5, sum: { visits: 4 }, dimensions: { countryName: '' } },
  ];
  assert.deepEqual(shapeGroups(rows, 'countryName'), [
    { name: '(không rõ)', views: 5, visits: 4 },
    { name: 'VN', views: 2, visits: 1 },
  ]);
  assert.deepEqual(shapeGroups(null, 'x'), []);
});

test('handleAnalytics: nhánh đã đăng nhập trả 200 và cache khi không lỗi', async () => {
  const put = [];
  globalThis.caches = { default: { match: async () => undefined, put: async (k, r) => put.push(k) } };
  globalThis.fetch = async () => new Response(JSON.stringify({ data: { viewer: { accounts: [{ rows: [] }] } } }));
  const json = (body, status) => new Response(JSON.stringify(body), { status });
  const env = { CF_API_TOKEN: 't', CF_ACCOUNT_ID: 'a' };
  const res = await handleAnalytics(new Request('https://x/_analytics?days=7'), env, {}, async () => true, json);
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).errors, {});
  assert.equal(put.length, 1);
});
