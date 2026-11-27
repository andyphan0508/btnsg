/**
 * Cloudflare Pages Function — tiêm og:title, og:description, canonical khi bot Facebook / Zalo / Twitter
 * truy cập /bai-giang/<id>. Người dùng thật đi thẳng qua static SPA (context.next()).
 */

const CRAWLER_UA =
  /facebookexternalhit|Facebot|Zalo|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|WhatsApp/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const escapeAttr = (text = '') =>
  String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const stripTags = (text = '') =>
  String(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export async function onRequest(context) {
  const { request, params, waitUntil } = context;
  const ua = request.headers.get('user-agent') || '';
  const id = String(params?.sermonId || '');

  if (request.method !== 'GET' || !CRAWLER_UA.test(ua) || !UUID.test(id)) {
    return context.next();
  }

  const cacheHit = await caches.default.match(request);
  if (cacheHit) return cacheHit;

  try {
    // Dùng lại /api/library (đã có cache s-maxage) thay vì tự gọi Supabase.
    const apiRes = await fetch(new URL(`/api/library?t=sermons&id=${id}`, request.url));
    if (!apiRes.ok) return context.next();
    const { sermon } = await apiRes.json();
    if (!sermon?.title) return context.next();

    const assetRes = await context.env.ASSETS.fetch(new URL('/index.html', request.url));
    if (!assetRes.ok) return context.next();

    const rawHtml = await assetRes.text();
    const title = escapeAttr(`${sermon.title} — Ban Thanh Niên HTTL Sài Gòn`);
    const fallback = [sermon.speaker, sermon.scripture].filter(Boolean).join(' · ');
    const desc = escapeAttr((stripTags(sermon.content) || fallback || sermon.title).slice(0, 200));
    const pageUrl = escapeAttr(request.url);

    const html = rawHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`)
      .replace(/(<meta\s+name="description"\s+content=")[^"]*/i, `$1${desc}`)
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*/i, `$1${title}`)
      .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/i, `$1${desc}`)
      .replace(/(<meta\s+property="og:url"\s+content=")[^"]*/i, `$1${pageUrl}`)
      .replace(/(<meta\s+property="og:type"\s+content=")[^"]*/i, `$1article`)
      .replace(/<\/head>/i, `<link rel="canonical" href="${pageUrl}" /></head>`);

    const response = new Response(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
    waitUntil(caches.default.put(request, response.clone()));
    return response;
  } catch {
    return context.next();
  }
}
