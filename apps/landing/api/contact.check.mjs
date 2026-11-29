// Tự kiểm tra: node apps/landing/api/contact.check.mjs  (fake PostgREST trong bộ nhớ)
import assert from 'node:assert/strict';
import handler from './contact.js';

process.env.SUPABASE_URL = 'https://x.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc-key';

const threads = [];
const messages = [];
let n = 0;
const ok = (data) => new Response(JSON.stringify(data), { status: 200 });
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const u = new URL(url);
  const table = u.pathname.split('/').pop();
  const q = (k) => u.searchParams.get(k)?.replace(/^(eq|gte)\./, '');
  const data = body ? JSON.parse(body) : null;
  if (table === 'contact_threads') {
    if (method === 'POST') {
      const row = { id: `t${++n}`, status: 'moi', unread_visitor: false, ...data };
      threads.push(row);
      return ok([row]);
    }
    const rows = threads.filter((t) => (q('token_hash') ? t.token_hash === q('token_hash') : q('ip_hash') ? t.ip_hash === q('ip_hash') : t.id === q('id')));
    if (method === 'PATCH') return rows.forEach((r) => Object.assign(r, data)) || ok(null);
    return ok(rows);
  }
  if (method === 'POST') return messages.push({ id: `m${++n}`, created_at: new Date().toISOString(), author: 'secret', ...data }) && ok(null);
  const cols = q('select').split(',');
  return ok(messages.filter((m) => m.thread_id === q('thread_id')).reverse().map((m) => Object.fromEntries(cols.map((c) => [c, m[c]]))));
};

const call = async (payload, headers = {}) => {
  let out;
  const h = {};
  await handler(
    { method: 'POST', headers, body: payload },
    { setHeader: (k, v) => (h[k] = v), status: (s) => ({ json: (d) => (out = { status: s, body: d, h }) }) },
  );
  return out;
};

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const sentA = await call({ action: 'send', token: A, name: 'An', contact: '0900', message: 'Xin chào' });
assert.equal(sentA.status, 200);
assert.equal(sentA.body.thread.messages[0].body, 'Xin chào');
assert.ok(!('author' in sentA.body.thread.messages[0]));
assert.ok(threads[0].token_hash !== A && /^[0-9a-f]{64}$/.test(threads[0].token_hash)); // (5) lưu hash
assert.ok(!JSON.stringify(threads).includes(A));
const readB = await call({ action: 'read', token: B }); // (1) B không đọc được thread của A
assert.equal(readB.body.thread, null);
assert.equal((await call({ action: 'read', token: A })).body.thread.messages.length, 1);
const hp = await call({ action: 'send', token: B, name: 'x', contact: 'y', message: 'spam', website: 'http://x' }); // (3)
assert.deepEqual(hp.body, { ok: true, thread: null });
assert.equal(threads.length, 1);
assert.equal((await call({ action: 'read', token: 'short' })).status, 400); // (4)
for (const r of [sentA, readB, hp]) assert.equal(r.h['Cache-Control'], 'no-store'); // (2)
console.log('contact.check OK');
