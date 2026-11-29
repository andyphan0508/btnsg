/**
 * Vercel / Cloudflare Pages Function — hộp thư liên hệ 2 chiều (xem supabase/migrations/0013_contact_usage.sql).
 *
 * POST { action: 'send' | 'read', token, name?, contact?, message?, website? }
 *  → { ok: true, thread: null | { name, contact, status, unread, messages: [{ id, sender, body, created_at }] } }
 *
 * `token` là mã bí mật do trình duyệt khách tự sinh; CSDL chỉ lưu sha256(token). Mọi phản hồi no-store
 * để CDN không bao giờ giữ cuộc trò chuyện của người này đưa cho người khác.
 * Thiếu cấu hình / chưa chạy migration → 503 { fallback: true } để client dùng đường email cũ.
 *
 * Biến môi trường: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */

const send = (res, status, payload) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(status).json(payload);
};

const sha256 = async (text) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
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
  if (response.ok) {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  const text = await response.text();
  if (response.status === 404 || /PGRST205|42P01/.test(text)) throw new MissingTable();
  throw new Error(`Supabase ${response.status}: ${text.slice(0, 200)}`);
};

const hourAgo = () => encodeURIComponent(new Date(Date.now() - 3600_000).toISOString());

const loadThread = async (thread, markRead) => {
  const rows = await db(
    `contact_messages?thread_id=eq.${thread.id}&select=id,sender,body,created_at&order=created_at.desc&limit=200`,
  );
  const unread = Boolean(thread.unread_visitor);
  if (markRead && unread) {
    await db(`contact_threads?id=eq.${thread.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ unread_visitor: false }),
    });
  }
  return {
    name: thread.name,
    contact: thread.contact,
    status: thread.status,
    unread,
    messages: rows.reverse(),
  };
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Chỉ hỗ trợ POST.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return send(res, 503, { error: 'Hộp thư chưa được cấu hình.', fallback: true });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const { action, token, website } = body ?? {};
  if (typeof token !== 'string' || !/^[0-9a-f-]{64,100}$/i.test(token)) {
    return send(res, 400, { error: 'Mã trình duyệt không hợp lệ.' });
  }
  if (website) return send(res, 200, { ok: true, thread: null }); // honeypot: bot điền ô ẩn
  if (action !== 'send' && action !== 'read') return send(res, 400, { error: 'Yêu cầu không hợp lệ.' });

  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  try {
    const tokenHash = await sha256(token);
    const found = await db(`contact_threads?token_hash=eq.${tokenHash}&select=*&limit=1`);
    let thread = found?.[0];

    if (action === 'read') {
      return send(res, 200, { ok: true, thread: thread ? await loadThread(thread, true) : null });
    }

    const message = str(body.message);
    const name = str(body.name);
    const contact = str(body.contact);
    if (!message || message.length > 2000) {
      return send(res, 400, { error: 'Lời nhắn cần từ 1 đến 2000 ký tự.' });
    }
    if (name.length > 80 || contact.length > 120) {
      return send(res, 400, { error: 'Họ tên tối đa 80 ký tự, thông tin liên hệ tối đa 120 ký tự.' });
    }

    if (!thread) {
      if (!name || !contact) {
        return send(res, 400, { error: 'Vui lòng nhập họ tên và email / số điện thoại để Ban liên hệ lại.' });
      }
      const ip = (req.headers?.['cf-connecting-ip'] || String(req.headers?.['x-forwarded-for'] || '').split(',')[0]).trim();
      const ipHash = await sha256(ip + process.env.SUPABASE_SERVICE_ROLE_KEY);
      const recent = await db(`contact_threads?ip_hash=eq.${ipHash}&created_at=gte.${hourAgo()}&select=id`);
      if (recent.length >= 5) {
        return send(res, 429, { error: 'Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau ít phút.' });
      }
      const created = await db('contact_threads', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ token_hash: tokenHash, name, contact, ip_hash: ipHash }),
      });
      thread = created[0];
    } else {
      const recent = await db(`contact_messages?thread_id=eq.${thread.id}&sender=eq.visitor&created_at=gte.${hourAgo()}&select=id`);
      if (recent.length >= 20) {
        return send(res, 429, { error: 'Bạn nhắn hơi nhanh. Vui lòng thử lại sau ít phút.' });
      }
      const patch = {};
      if (name) patch.name = name;
      if (contact) patch.contact = contact;
      if (Object.keys(patch).length) {
        await db(`contact_threads?id=eq.${thread.id}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify(patch),
        });
        Object.assign(thread, patch);
      }
    }

    await db('contact_messages', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ thread_id: thread.id, sender: 'visitor', body: message }),
    });
    // Gửi xong thì khách đang xem rồi → không cần báo "chưa đọc" cho chính họ.
    const fresh = (await db(`contact_threads?id=eq.${thread.id}&select=*`))[0] ?? thread;
    return send(res, 200, { ok: true, thread: await loadThread(fresh, true) });
  } catch (err) {
    if (err instanceof MissingTable) {
      return send(res, 503, { error: 'Hộp thư chưa sẵn sàng.', fallback: true });
    }
    return send(res, 502, { error: 'Không xử lý được yêu cầu. Vui lòng thử lại sau.' });
  }
}
