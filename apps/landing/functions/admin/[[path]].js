// Dashboard là SPA riêng ở /admin: mọi trang con (/admin/tai-khoan…) trả khung index.html của dashboard,
// không phải trang chủ landing. Tệp tĩnh /admin/assets/* không qua đây (loại trong _routes.json).
// _headers không áp cho phản hồi của Function nên đặt header bảo vệ ngay tại đây.
export const onRequest = async ({ request, env }) => {
  const shell = await env.ASSETS.fetch(new URL('/admin/', request.url));
  const res = new Response(shell.body, shell);
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Content-Security-Policy', "frame-ancestors 'none'");
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return res;
};
