/**
 * Cloudflare (Worker btnsg-images gọi mỗi 6 giờ → Pages Function): lấy bài "Bài Học Kinh Thánh Hàng Ngày" của httlvn.org
 * và đăng vào chuyên mục Tĩnh nguyện (bảng posts, category 'tinh-nguyen'), ghi rõ nguồn + link bài gốc.
 *
 * - Nguồn: RSS của chuyên mục (10 bài mới nhất, có đủ nội dung) — không cần đọc HTML trang web.
 * - Ngày của bài = ngày ghi ở cuối tiêu đề ("… – 1/12/2026"); httlvn đăng tối hôm trước.
 * - Lấy bài của hôm nay; lỡ cron hỏng vài hôm thì bù tối đa CATCH_UP_DAYS ngày gần nhất.
 * - Không đăng trùng: bỏ qua ngày đã có bài mang thẻ TAG (bài tự đăng) hoặc bài cùng tiêu đề (Ban đăng tay);
 *   bài Ban tự viết khác tiêu đề cùng ngày không chặn bài tự động.
 *
 * GET /api/devotion-import?dry=1 → xem trước bài trong feed (không đọc/ghi Supabase, không cần CRON_SECRET).
 */

const FEED_URL = 'https://httlvn.org/hoc-biet-chua-moi-ngay/feed';
const CATCH_UP_DAYS = 2;
const TAG = 'Bài Học Kinh Thánh Hàng Ngày';
// Ban bắt đầu dùng bài tự động từ ngày này — không đăng bù bài cũ hơn.
const START_DATE = '2026-12-02';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) =>
  String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

const unCdata = (s) => String(s || '').replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1');
const tag = (xml, name) => unCdata((xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1]);
const plain = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** HTML bài WordPress → Markdown mà landing đọc được (đoạn, **đậm**, *nghiêng*, [link](url)). */
export function htmlToMarkdown(html) {
  let s = html
    .replace(/<(audio|script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(\/?)b\b[^>]*>/gi, '<$1strong>')
    .replace(/<(\/?)i\b[^>]*>/gi, '<$1em>')
    .replace(/<(\/?)(strong|em)\b[^>]*>/gi, '<$1$2>'); // bỏ style="…"
  // Bộ đọc Markdown của landing không lồng *nghiêng* trong **đậm** → chỉ giữ thẻ định dạng ngoài cùng.
  let depth = 0;
  s = s.replace(/<(\/?)(strong|em)>/g, (m, close) => (close ? (--depth === 0 ? m : '') : ++depth === 1 ? m : ''));
  // WordPress hay cắt một đoạn nghiêng thành nhiều thẻ liền nhau → gộp lại để không ra "**…****…**".
  for (let prev; prev !== s; ) {
    prev = s;
    s = s
      .replace(/<\/(strong|em)>(\s*)<\1>/g, '$2')
      .replace(/<(strong|em)>(\s+)/g, '$2<$1>')
      .replace(/(\s+)<\/(strong|em)>/g, '</$2>$1')
      .replace(/<(strong|em)><\/\1>/g, '');
  }
  s = s
    .replace(/<strong>/g, '**')
    .replace(/<\/strong>/g, '**')
    .replace(/<em>/g, '*')
    .replace(/<\/em>/g, '*')
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, text) => `[${plain(text) || href}](${href})`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decode(s)
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Một <item> của RSS → bài tĩnh nguyện (chưa có id). Trả null nếu không đọc được ngày trong tiêu đề. */
export function parseItem(xml) {
  const fullTitle = plain(tag(xml, 'title'));
  const m = fullTitle.match(/^(.*?)\s*[–—-]\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/);
  if (!m) return null;
  const [, title, d, mo, y] = m;
  const date = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const link = plain(tag(xml, 'link'));
  const audio = (xml.match(/<enclosure[^>]*url="([^"]+)"/) || [])[1] || '';
  const html = tag(xml, 'content:encoded');

  // Đoạn đầu có chữ: câu Kinh Thánh (VD "Phục Truyền 32:4-12") — hiện riêng ở ô scripture, không lặp trong bài.
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((p) => p[0]);
  const firstIdx = paragraphs.findIndex((p) => plain(p));
  const scripture = firstIdx >= 0 && plain(paragraphs[firstIdx]).length <= 60 ? plain(paragraphs[firstIdx]) : '';
  const body = scripture ? html.replace(paragraphs[firstIdx], '') : html;
  const verse = paragraphs.slice(firstIdx + 1).map(plain).find(Boolean) || '';

  const content = [
    htmlToMarkdown(body),
    audio && `[Nghe bài đọc (MP3)](${audio})`,
    `Nguồn: [Bài Học Kinh Thánh Hàng Ngày – Hội Thánh Tin Lành Việt Nam](${link})`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    title,
    date,
    scripture,
    description: verse.length > 220 ? `${verse.slice(0, 217).trimEnd()}…` : verse,
    content,
    link,
  };
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
const todayVN = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Chọn bài cần đăng: ngày trong [hôm nay − CATCH_UP_DAYS, hôm nay], chưa có bài tự đăng ngày đó hay bài cùng tiêu đề. */
export function pickNew(items, existing, today) {
  const from = [addDays(today, -CATCH_UP_DAYS), START_DATE].sort()[1];
  const auto = new Set(existing.filter((p) => p.tags?.includes(TAG)).map((p) => p.date));
  const titles = new Set(existing.map((p) => `${p.date}|${p.title.trim().toLowerCase()}`));
  return items.filter(
    (it) =>
      it && it.date >= from && it.date <= today && !auto.has(it.date) && !titles.has(`${it.date}|${it.title.trim().toLowerCase()}`),
  );
}

export default async function handler(req, res) {
  const dry = 'dry' in (req.query || {});
  const secret = process.env.CRON_SECRET;
  if (!dry && secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Không có quyền' });
  }
  res.setHeader('Cache-Control', 'no-store');

  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dry && (!url || !key)) return res.status(503).json({ error: 'Máy chủ chưa cấu hình Supabase' });
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const feed = await fetch(FEED_URL, { headers: { 'User-Agent': 'BTNSG-devotion-import (+https://btnsg.vercel.app)' } });
    if (!feed.ok) throw new Error(`httlvn.org trả về ${feed.status}`);
    const items = (await feed.text()).split('<item>').slice(1).map(parseItem).filter(Boolean);
    const today = todayVN();

    let existing = [];
    if (!dry) {
      const from = addDays(today, -CATCH_UP_DAYS);
      const r = await fetch(`${url}/rest/v1/posts?select=date,title,tags&category=eq.tinh-nguyen&date=gte.${from}`, { headers });
      if (!r.ok) throw new Error(`Supabase đọc posts lỗi ${r.status}: ${await r.text()}`);
      existing = await r.json();
    }
    const fresh = pickNew(items, existing, today);
    if (dry) return res.status(200).json({ today, feedItems: items.length, willImport: fresh });

    if (fresh.length) {
      const rows = fresh.map(({ link, ...p }) => ({ ...p, category: 'tinh-nguyen', published: true, tags: [TAG] }));
      const r = await fetch(`${url}/rest/v1/posts`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(rows) });
      if (!r.ok) throw new Error(`Supabase ghi posts lỗi ${r.status}: ${await r.text()}`);
    }
    if (!fresh.length && !items.some((it) => it.date === today)) {
      // Lỗi này hiện trong Vercel → Logs: httlvn chưa đăng bài hôm nay hoặc đổi định dạng tiêu đề.
      console.warn('[devotion-import] feed chưa có bài ngày', today);
    }
    return res.status(200).json({ ok: true, today, imported: fresh.map((p) => `${p.date} ${p.title}`) });
  } catch (error) {
    console.error('[devotion-import]', error);
    return res.status(502).json({ ok: false, error: String(error?.message || error) });
  }
}
