/**
 * GET /_analytics?days=7|30|90 — số liệu Cloudflare Web Analytics (beacon RUM, không cookie) cho dashboard.
 *
 * Cần (đặt bằng `npx wrangler secret put …` trong workers/images):
 *   CF_API_TOKEN   — API token quyền "Account → Account Analytics → Read"
 *   CF_ACCOUNT_ID  — Account ID (Workers & Pages → bên phải trang)
 * Tuỳ chọn: CF_WA_SITE_TAG — chỉ lấy 1 site Web Analytics (không đặt = mọi site trong account).
 *
 * Mỗi phần là 1 truy vấn GraphQL riêng: một phần lỗi (VD trường đổi tên) không làm hỏng các phần khác,
 * lỗi trả về trong `errors` để dashboard hiện đúng chỗ.
 */

const GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql';
const RANGES = new Set([7, 30, 90]);
const CACHE_SECONDS = 600;

/** Khoảng thời gian [start, end] tính đến hiện tại. */
export const rangeOf = (days, now = new Date()) => ({
  start: new Date(now.getTime() - days * 86400000).toISOString(),
  end: now.toISOString(),
});

const GROUPS = {
  countries: 'countryName',
  paths: 'requestPath',
  referrers: 'refererHost',
  devices: 'deviceType',
  browsers: 'userAgentBrowser',
  os: 'userAgentOS',
};

/** Giá trị ghi thẳng vào truy vấn (không dùng biến có kiểu — khỏi phụ thuộc tên kiểu input của schema). */
const lit = (value) => JSON.stringify(String(value));
/** Bộ lọc dạng chữ GraphQL: thời gian + (tuỳ chọn) site. */
export const filterOf = ({ start, end }, siteTag) =>
  `{ AND: [{ datetime_geq: ${lit(start)}, datetime_leq: ${lit(end)} }${siteTag ? `, { siteTag: ${lit(siteTag)} }` : ''}] }`;

const wrap = (account, node) => `{ viewer { accounts(filter: { accountTag: ${lit(account)} }) { ${node} } } }`;
const pageloads = (body, limit, orderBy) => (account, filter) =>
  wrap(account, `rows: rumPageloadEventsAdaptiveGroups(filter: ${filter}, limit: ${limit}${orderBy ? `, orderBy: [${orderBy}]` : ''}) { ${body} }`);

/** Chỉ số Core Web Vitals (p75), mỗi chỉ số 1 truy vấn. */
const VITALS = {
  lcp: 'largestContentfulPaintP75',
  inp: 'interactionToNextPaintP75',
  cls: 'cumulativeLayoutShiftP75',
  fcp: 'firstContentfulPaintP75',
};
const vitalQuery = (field) => (account, filter) =>
  wrap(account, `rows: rumWebVitalsEventsAdaptiveGroups(filter: ${filter}, limit: 1) { count quantiles { ${field} } }`);

/** Gộp các nhóm theo tên (bỏ trống thành "(không rõ)"), sắp nhiều → ít. */
export const shapeGroups = (rows, dim) =>
  (rows ?? [])
    .map((r) => ({ name: r.dimensions?.[dim] || '(không rõ)', views: r.count ?? 0, visits: r.sum?.visits ?? 0 }))
    .sort((a, b) => b.views - a.views);

/** Chạy mọi truy vấn và gom kết quả; dùng chung cho Worker và lệnh kiểm tra `node cf-check.mjs`. */
export async function collectAnalytics(env, days, fetchImpl = fetch) {
  const filter = filterOf(rangeOf(days), env.CF_WA_SITE_TAG);
  const errors = {};
  const run = async (name, build) => {
    try {
      const res = await fetchImpl(GRAPHQL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: build(env.CF_ACCOUNT_ID, filter) }),
      });
      const data = await res.json();
      if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join('; '));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return data.data?.viewer?.accounts?.[0]?.rows ?? [];
    } catch (error) {
      errors[name] = String(error.message || error).slice(0, 300);
      return null;
    }
  };

  const [total, daily, ...rest] = await Promise.all([
    run('totals', pageloads('count sum { visits }', 1)),
    run('daily', pageloads('count sum { visits } dimensions { date }', 100, 'date_ASC')),
    ...Object.entries(GROUPS).map(([name, dim]) =>
      run(name, pageloads(`count sum { visits } dimensions { ${dim} }`, 15, 'count_DESC')),
    ),
    ...Object.entries(VITALS).map(([name, field]) => run(`vitals.${name}`, vitalQuery(field))),
  ]);
  const groupRows = rest.slice(0, Object.keys(GROUPS).length);
  const vitalRows = rest.slice(Object.keys(GROUPS).length);

  return {
    configured: true,
    days,
    totals: total ? { views: total[0]?.count ?? 0, visits: total[0]?.sum?.visits ?? 0 } : null,
    daily: (daily ?? []).map((r) => ({ day: r.dimensions?.date, views: r.count ?? 0, visits: r.sum?.visits ?? 0 })),
    ...Object.fromEntries(Object.entries(GROUPS).map(([name, dim], i) => [name, shapeGroups(groupRows[i], dim)])),
    vitals: Object.fromEntries(
      Object.entries(VITALS).map(([name, field], i) => [
        name,
        vitalRows[i]?.[0] ? { p75: vitalRows[i][0].quantiles?.[field] ?? null, samples: vitalRows[i][0].count ?? 0 } : null,
      ]),
    ),
    errors,
  };
}


export async function handleAnalytics(request, env, cors, isApproved, json) {
  if (!(await isApproved(request, env))) {
    return json({ error: 'Cần đăng nhập dashboard bằng tài khoản ban nội dung.' }, 401, cors);
  }
  const days = Number(new URL(request.url).searchParams.get('days'));
  if (!RANGES.has(days)) return json({ error: 'days phải là 7, 30 hoặc 90.' }, 400, cors);
  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID) return json({ configured: false }, 200, cors);

  // Cache theo khoảng ngày (không theo người gọi — số liệu như nhau cho mọi tài khoản được xem).
  const cacheKey = new Request(`https://analytics.cache/${days}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return json(await hit.json(), 200, cors);

  const body = await collectAnalytics(env, days);
  // Có lỗi thì không cache, để sửa cấu hình xong là thấy ngay.
  if (Object.keys(body.errors).length === 0) {
    await caches.default.put(cacheKey, new Response(JSON.stringify(body), { headers: { 'Cache-Control': `max-age=${CACHE_SECONDS}` } }));
  }
  return json(body, 200, { ...cors, 'Cache-Control': 'no-store' });
}
