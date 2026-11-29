// Tự kiểm tra tìm ảnh mồ côi: npx tsx apps/dashboard/src/lib/orphans.check.ts
import assert from 'node:assert/strict';
import { extractKeys, findOrphans, type StoredFile } from './orphans';

const id = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-${String(n).repeat(12)}`;
const now = Date.parse('2026-11-29T12:00:00Z');
const old = '2026-11-01T00:00:00Z';
const file = (key: string, uploaded = old): StoredFile => ({ key, size: 1, uploaded });

const siteKey = `site/${id(1)}.webp`;
const siteSb = `site/${id(2)}.jpg`;
const postKey = `posts/${id(3)}/${id(4)}.webp`;
const momentThumb = `2026-11-23/${id(5)}-thumb.webp`;
const fresh = `khac/${id(6)}.webp`;
const lost = `audio/${id(7)}.mp3`;

const referenced = new Set([
  ...extractKeys(JSON.stringify({ board: [{ photo: `https://img.example.workers.dev/${siteKey}` }] })),
  ...extractKeys(JSON.stringify({ hero: `https://x.supabase.co/storage/v1/object/public/moments/${siteSb}` })),
  ...extractKeys(`Nội dung ![ảnh](https://img.example.workers.dev/${postKey}) hết`),
  ...extractKeys(`https://x.supabase.co/storage/v1/object/public/moments/${momentThumb.replace('/', '%2F')}`),
]);

const files = [siteKey, siteSb, postKey, momentThumb, lost].map((k) => file(k)).concat(file(fresh, '2026-11-29T11:00:00Z'));
assert.deepEqual(findOrphans(files, referenced, now).map((f) => f.key), [lost]);
assert.deepEqual(extractKeys('không có gì'), []);
console.log('orphans.check: OK');
