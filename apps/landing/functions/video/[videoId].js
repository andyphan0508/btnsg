/**
 * Cloudflare Pages Function — tiêm thẻ Open Graph động (og:title, og:description, og:image)
 * khi bot Facebook / Zalo / Telegram / Twitter truy cập trực tiếp đường dẫn /video/<id>.
 * Người dùng thật đi thẳng qua static SPA (context.next()).
 */

const CRAWLER_UA =
  /facebookexternalhit|Facebot|Zalo|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|WhatsApp/i;

const escapeAttr = (text = '') =>
  String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const extractYoutubeThumb = (rawUrl = '') => {
  const match = String(rawUrl).match(/(?:youtube\.com\/(?:watch\?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/);
  return match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : '';
};

export async function onRequest(context) {
  const { request, env, params, waitUntil } = context;
  const ua = request.headers.get('user-agent') || '';
  const videoId = decodeURIComponent(String(params?.videoId || '')).trim();

  if (request.method !== 'GET' || !CRAWLER_UA.test(ua) || !videoId) {
    return context.next();
  }

  const supabaseUrl = (env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const supabaseKey = env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return context.next();
  }

  const cacheHit = await caches.default.match(request);
  if (cacheHit) return cacheHit;

  try {
    const apiRes = await fetch(
      `${supabaseUrl}/rest/v1/site_content?select=value&key=eq.videos`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } },
    );
    if (!apiRes.ok) return context.next();
    const rows = await apiRes.json();
    const rawList = Array.isArray(rows) && Array.isArray(rows[0]?.value) ? rows[0].value : [];
    const video = rawList.find((v, idx) => v && v.published !== false && String(v.id || `vid-${idx}`) === videoId);
    if (!video || !video.title) return context.next();

    const assetRes = await env.ASSETS.fetch(new URL('/index.html', request.url));
    if (!assetRes.ok) return context.next();

    const rawHtml = await assetRes.text();
    const title = escapeAttr(`${video.title} — Ban Thanh Niên HTTL Sài Gòn`);
    const desc = escapeAttr((String(video.description || '').trim() || `Video ${video.category || 'Ban Thanh Niên'} — Ban Thanh Niên HTTL Sài Gòn`).slice(0, 200));
    const pageUrl = escapeAttr(request.url);
    const thumb = escapeAttr(extractYoutubeThumb(video.url));

    let html = rawHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`)
      .replace(/(<meta\s+name="description"\s+content=")[^"]*/i, `$1${desc}`)
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*/i, `$1${title}`)
      .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/i, `$1${desc}`)
      .replace(/(<meta\s+property="og:url"\s+content=")[^"]*/i, `$1${pageUrl}`)
      .replace(/(<meta\s+property="og:type"\s+content=")[^"]*/i, `$1video.other`);

    if (thumb) {
      html = html.replace(/(<meta\s+property="og:image"\s+content=")[^"]*/i, `$1${thumb}`);
    }

    const response = new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    });
    waitUntil(caches.default.put(request, response.clone()));
    return response;
  } catch {
    return context.next();
  }
}
