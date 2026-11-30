/**
 * Vercel / Cloudflare Pages Function — thống kê truy cập (xem supabase/migrations/0014_page_views.sql).
 *
 * POST { v: viewId, s: sessionId, p: path, r: referrerHost, d: device, l: lang, ms: durationMs, t: startedAtISO }
 *  → 204 (đã ghi, hoặc bỏ qua vì là bot); 400 dữ liệu sai; 503 { fallback: true } khi thiếu cấu hình / chưa chạy migration.
 *
 * Không cookie, không lưu IP. Mọi phản hồi no-store. Client dùng sendBeacon (text/plain) nên body có thể là chuỗi JSON.
 * Biến môi trường: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */

const send = (res, status, payload) => {
  res.setHeader('Cache-Control', 'no-store');
  if (payload === undefined) return res.status(status).end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(payload);
};

class MissingTable extends Error {}

const db = async (path, options = {}) => {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (response.ok) return null;
  const text = await response.text();
  if (response.status === 404 || /PGRST205|42P01/.test(text)) throw new MissingTable();
  throw new Error(`Supabase ${response.status}: ${text.slice(0, 200)}`);
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i;
const MAX_MS = 7_200_000;

/** Trả về dòng hợp lệ hoặc null. */
const parse = (b) => {
  if (!b || typeof b !== 'object') return null;
  const { v, s, p, r, d, l, ms, t } = b;
  if (typeof v !== 'string' || !UUID.test(v) || typeof s !== 'string' || !UUID.test(s)) return null;

  if (typeof p !== 'string') return null;
  const path = p.split(/[?#]/)[0];
  if (!path.startsWith('/') || path.length > 300 || /[\s\u0000-\u001f\u007f]/.test(path)) return null;

  let host = '';
  if (r !== undefined && r !== null && r !== '') {
    if (typeof r !== 'string') return null;
    host = r.toLowerCase().replace(/^www\./, '');
    if (!/^[a-z0-9.-]{1,100}$/.test(host)) return null;
  }

  if (!['mobile', 'tablet', 'desktop'].includes(d) || !['vi', 'en'].includes(l)) return null;

  const num = Number(ms);
  if (typeof ms === 'boolean' || ms === null || !Number.isFinite(num)) return null;
  const duration = Math.min(MAX_MS, Math.max(0, Math.round(num)));

  const now = Date.now();
  const at = typeof t === 'string' ? Date.parse(t) : NaN;
  const started = Number.isFinite(at) && at >= now - 3 * 3600_000 && at <= now + 5 * 60_000 ? at : now;

  return {
    view_id: v.toLowerCase(),
    session_id: s.toLowerCase(),
    path,
    referrer_host: host,
    device: d,
    lang: l,
    duration_ms: duration,
    started_at: new Date(started).toISOString(),
  };
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Chỉ hỗ trợ POST.' });
  if (BOT.test(String(req.headers?.['user-agent'] || ''))) return send(res, 204);
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return send(res, 503, { error: 'Thống kê chưa được cấu hình.', fallback: true });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const row = parse(body);
  if (!row) return send(res, 400, { error: 'Dữ liệu không hợp lệ.' });

  try {
    // Upsert theo view_id. Client chỉ gửi tổng thời gian tăng dần cho cùng một view_id,
    // nên "ghi sau cùng thắng" cũng chính là giá trị lớn nhất — không cần so sánh phía server.
    await db('page_views?on_conflict=view_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(row),
    });
    return send(res, 204);
  } catch (err) {
    if (err instanceof MissingTable) return send(res, 503, { error: 'Thống kê chưa sẵn sàng.', fallback: true });
    return send(res, 502, { error: 'Không ghi được số liệu.' });
  }
}
