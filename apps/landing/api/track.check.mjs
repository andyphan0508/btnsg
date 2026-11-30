// Tự kiểm tra: node apps/landing/api/track.check.mjs  (fake PostgREST trong bộ nhớ)
import assert from 'node:assert/strict';
import handler from './track.js';

process.env.SUPABASE_URL = 'https://x.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';

const rows = new Map();
globalThis.fetch = async (url, { method, body, headers }) => {
  assert.match(String(url), /\/rest\/v1\/page_views\?on_conflict=view_id$/);
  assert.equal(method, 'POST');
  assert.match(headers.Prefer, /resolution=merge-duplicates/);
  const row = JSON.parse(body);
  rows.set(row.view_id, { ...rows.get(row.view_id), ...row });
  return new Response(null, { status: 201 });
};

const call = async (body, headers = {}) => {
  let out;
  const h = {};
  const res = {
    setHeader: (k, v) => (h[k] = v),
    status: (s) => ({ json: (d) => (out = { status: s, body: d, h }), end: () => (out = { status: s, h }) }),
  };
  await handler({ method: 'POST', headers, body }, res);
  return out;
};

const V = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const base = { v: V, s: S, p: '/tin-tuc', r: 'WWW.Facebook.com', d: 'mobile', l: 'vi', ms: 5000, t: new Date().toISOString() };
const results = [];

results.push(await call({ ...base, p: '/tin-tuc?x=1#y', ms: 99_999_999 }));
assert.equal(results[0].status, 204);
assert.equal(rows.get(V).path, '/tin-tuc');
assert.equal(rows.get(V).duration_ms, 7_200_000);
assert.equal(rows.get(V).referrer_host, 'facebook.com');

results.push(await call(JSON.stringify({ ...base, ms: 8000 }))); // chuỗi JSON như sendBeacon
assert.equal(results[1].status, 204);
assert.equal(rows.get(V).duration_ms, 8000);
assert.equal(rows.size, 1);

const before = rows.size;
results.push(await call({ ...base, v: '33333333-3333-4333-8333-333333333333' }, { 'user-agent': 'Googlebot/2.1' }));
assert.equal(results[2].status, 204);
assert.equal(rows.size, before);

results.push(await call({ ...base, v: 'not-a-uuid' }));
assert.equal(results[3].status, 400);
results.push(await call({ ...base, p: 'tin-tuc' }));
assert.equal(results[4].status, 400);

for (const r of results) assert.equal(r.h['Cache-Control'], 'no-store');
console.log('track.check OK');
