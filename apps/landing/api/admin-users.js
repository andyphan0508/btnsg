/**
 * Admin tổng tạo tài khoản cho các ban (không cần người dùng tự đăng ký rồi chờ duyệt).
 *
 * POST { action: 'create', email, password, fullName, role } → tạo tài khoản đã xác nhận email, đã duyệt, đúng vai trò
 * POST { action: 'password', userId, password }               → đặt lại mật khẩu tạm
 * Header: Authorization: Bearer <access_token của Admin tổng đang đăng nhập dashboard>
 *
 * Mật khẩu chỉ đi qua đây tới Supabase Auth, không lưu ở đâu khác.
 * Biến môi trường: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (đã có cho push-send).
 */

const ROLES = ['admin', 'bdh', 'linhvu', 'truyenthong', 'quiz'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const send = (res, status, payload) => {
  Object.entries(jsonHeaders).forEach(([key, value]) => res.setHeader(key, value));
  res.status(status).json(payload);
};

const base = () => (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const serviceHeaders = () => ({
  apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
});

/** Chỉ Admin tổng (role admin, đã duyệt) mới được tạo tài khoản. */
async function authorizeAdmin(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return { ok: false, status: 401, error: 'Thiếu token đăng nhập.' };

  const userRes = await fetch(`${base()}/auth/v1/user`, {
    headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) return { ok: false, status: 401, error: 'Phiên đăng nhập không hợp lệ.' };
  const user = await userRes.json();

  const profileRes = await fetch(`${base()}/rest/v1/profiles?id=eq.${user.id}&select=role,approved`, {
    headers: serviceHeaders(),
  });
  const [profile] = (await profileRes.json().catch(() => [])) || [];
  if (!profile?.approved || profile.role !== 'admin') {
    return { ok: false, status: 403, error: 'Chỉ Admin tổng được tạo tài khoản.' };
  }
  return { ok: true };
}

const authError = async (r) => {
  const body = await r.json().catch(() => ({}));
  const msg = body.msg || body.message || body.error_description || body.error || `HTTP ${r.status}`;
  if (/already (been )?registered|already exists/i.test(msg)) return 'Email này đã có tài khoản.';
  if (/password/i.test(msg)) return `Mật khẩu chưa đạt yêu cầu: ${msg}`;
  return msg;
};

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    Object.entries(jsonHeaders).forEach(([key, value]) => res.setHeader(key, value));
    return res.status(204).end();
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Method không được hỗ trợ.' });

  const missing = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'].filter((k) => !process.env[k]);
  if (missing.length) return send(res, 500, { error: `Server thiếu biến môi trường: ${missing.join(', ')}` });

  try {
    const auth = await authorizeAdmin(req);
    if (!auth.ok) return send(res, auth.status, { error: auth.error });

    const body = typeof req.body === 'object' && req.body ? req.body : {};
    const password = String(body.password ?? '');
    if (password.length < 8) return send(res, 400, { error: 'Mật khẩu tạm cần ít nhất 8 ký tự.' });

    if (body.action === 'password') {
      const userId = String(body.userId ?? '');
      if (!UUID_RE.test(userId)) return send(res, 400, { error: 'Thiếu tài khoản cần đặt lại mật khẩu.' });
      const r = await fetch(`${base()}/auth/v1/admin/users/${userId}`, {
        method: 'PUT',
        headers: serviceHeaders(),
        body: JSON.stringify({ password }),
      });
      if (!r.ok) return send(res, 400, { error: await authError(r) });
      return send(res, 200, { ok: true });
    }

    if (body.action !== 'create') return send(res, 400, { error: 'Thao tác không hợp lệ.' });
    const email = String(body.email ?? '').trim().toLowerCase();
    const fullName = String(body.fullName ?? '').trim().slice(0, 120);
    const role = String(body.role ?? '');
    if (!EMAIL_RE.test(email)) return send(res, 400, { error: 'Email không hợp lệ.' });
    if (!fullName) return send(res, 400, { error: 'Cần nhập họ tên.' });
    if (!ROLES.includes(role)) return send(res, 400, { error: 'Vai trò không hợp lệ.' });

    // Tạo trong Auth (đã xác nhận email) → trigger handle_new_user tạo dòng profiles → gán vai trò + duyệt.
    const created = await fetch(`${base()}/auth/v1/admin/users`, {
      method: 'POST',
      headers: serviceHeaders(),
      body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: fullName } }),
    });
    if (!created.ok) return send(res, 400, { error: await authError(created) });
    const user = await created.json();

    const patch = await fetch(`${base()}/rest/v1/profiles?id=eq.${user.id}`, {
      method: 'PATCH',
      headers: { ...serviceHeaders(), Prefer: 'return=minimal' },
      body: JSON.stringify({ role, approved: true, full_name: fullName }),
    });
    if (!patch.ok) {
      const detail = await patch.text();
      const hint = /profiles_role_check/.test(detail) ? ' Cần chạy migration 0016_roles.sql trước.' : '';
      return send(res, 500, {
        error: `Đã tạo tài khoản nhưng chưa gán được vai trò.${hint} Vào danh sách bên dưới để chọn vai trò và bấm Duyệt.`,
      });
    }
    return send(res, 200, { ok: true, id: user.id });
  } catch (error) {
    return send(res, 500, { error: error instanceof Error ? error.message : String(error) });
  }
}
