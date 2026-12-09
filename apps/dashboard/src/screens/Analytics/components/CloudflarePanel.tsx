import { useEffect, useState } from 'react';
import { FiCloud } from 'react-icons/fi';
import { supabase } from '../../../lib/supabase';
import { IMAGES_URL } from '../../../lib/images';
import { fillDays } from '../../../lib/analytics';
import { Bars, DailyChart } from './charts';
import Card from '../../../components/StatCard';
import { num } from '../../../utils/format';

type Group = { name: string; views: number; visits: number };
type Vital = { p75: number | null; samples: number } | null;
export type CfData = {
  configured: boolean;
  totals: { views: number; visits: number } | null;
  daily: { day: string; views: number; visits: number }[];
  countries: Group[];
  paths: Group[];
  referrers: Group[];
  devices: Group[];
  browsers: Group[];
  os: Group[];
  vitals: Record<'lcp' | 'inp' | 'cls' | 'fcp', Vital>;
  errors: Record<string, string>;
};

/** Ngưỡng Core Web Vitals của Google (tốt ≤ good, kém > poor). */
const VITALS = [
  { key: 'lcp', name: 'Tải nội dung chính (LCP)', good: 2500, poor: 4000, unit: 'ms', hint: 'Bao lâu thì ảnh/chữ lớn nhất hiện ra' },
  { key: 'inp', name: 'Phản hồi khi bấm (INP)', good: 200, poor: 500, unit: 'ms', hint: 'Bấm nút xong bao lâu thì trang phản ứng' },
  { key: 'cls', name: 'Độ xô lệch bố cục (CLS)', good: 0.1, poor: 0.25, unit: '', hint: 'Trang có bị nhảy khi đang tải' },
  { key: 'fcp', name: 'Hiện chữ đầu tiên (FCP)', good: 1800, poor: 3000, unit: 'ms', hint: 'Bao lâu thì thấy nội dung đầu tiên' },
] as const;

/**
 * Cloudflare trả thời gian theo micro-giây; đổi sang ms.
 * ponytail: đoán theo độ lớn (> 30 000 coi là µs) — nếu Cloudflare đổi đơn vị chỉ cần sửa ở đây.
 */
export const toMs = (v: number) => (v > 30000 ? v / 1000 : v);

const vitalText = (unit: string, v: number) =>
  unit === 'ms' ? (toMs(v) >= 1000 ? `${(toMs(v) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} giây` : `${Math.round(toMs(v))} ms`) : v.toLocaleString('vi-VN', { maximumFractionDigits: 3 });

const share = (items: Group[]) => {
  const total = items.reduce((a, g) => a + g.views, 0) || 1;
  return items.slice(0, 8).map((g) => ({ name: g.name, value: g.views, share: g.views / total }));
};

const DEVICE: Record<string, string> = { mobile: 'Điện thoại', desktop: 'Máy tính', tablet: 'Máy tính bảng' };

const SectionError = ({ msg }: { msg?: string }) => (msg ? <p className="form-error">Chưa đọc được: {msg}</p> : null);

const CloudflarePanel = ({ days, today }: { days: number; today: string }) => {
  const [data, setData] = useState<CfData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!IMAGES_URL) return;
    let alive = true;
    setError(null);
    (async () => {
      try {
        const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : '';
        const res = await fetch(`${IMAGES_URL}/_analytics?days=${days}`, { headers: { Authorization: `Bearer ${token ?? ''}` } });
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
        if (alive) setData(body as CfData);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [days]);

  const head = (
    <div className="anx-cf-head">
      <span className="anx-cf-icon" aria-hidden><FiCloud /></span>
      <div>
        <h3>Cloudflare Web Analytics</h3>
        <p className="cell-muted">Đo trực tiếp ở mạng Cloudflare: quốc gia, trình duyệt, hệ điều hành và tốc độ tải trang thật của người xem.</p>
      </div>
    </div>
  );

  if (!IMAGES_URL) return null;
  if (error) return <section className="anx-cf">{head}<div className="card"><p className="form-error">{error}</p></div></section>;
  if (!data) return <section className="anx-cf">{head}<div className="card"><p className="cell-muted">Đang tải số liệu Cloudflare…</p></div></section>;
  if (!data.configured) {
    return (
      <section className="anx-cf">
        {head}
        <div className="card anx-cf-setup">
          <b>Chưa kết nối Cloudflare — 3 bước (một lần):</b>
          <ol>
            <li>Cloudflare → Workers &amp; Pages → <b>btnsg-landing</b> → Metrics → bấm <b>Enable Web Analytics</b>.</li>
            <li>My Profile → API Tokens → Create Token → Custom: quyền <b>Account · Account Analytics · Read</b>.</li>
            <li>Trong thư mục <code>workers/images</code> chạy <code>npx wrangler secret put CF_API_TOKEN</code> (dán token) và <code>npx wrangler secret put CF_ACCOUNT_ID</code> (Account ID).</li>
          </ol>
        </div>
      </section>
    );
  }

  const e = data.errors ?? {};
  const daily = fillDays(data.daily.map((d) => ({ day: d.day, views: d.views, sessions: d.visits })), days, today);
  const t = data.totals;
  return (
    <section className="anx-cf">
      {head}
      <div className="stx-bento">
        <section className="card stx-card stx-span-6">
          <SectionError msg={e.totals} />
          {t && (
            <div className="stx-stats anx-kpi anx-kpi--cf">
              <div className="stx-stat"><strong>{num(t.views)}</strong><span>Lượt xem trang</span></div>
              <div className="stx-stat"><strong>{num(t.visits)}</strong><span>Lượt ghé thăm</span></div>
              <div className="stx-stat"><strong>{t.visits ? (t.views / t.visits).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '–'}</strong><span>Trang / lượt ghé</span></div>
              <div className="stx-stat"><strong>{data.countries.length}</strong><span>Quốc gia</span></div>
            </div>
          )}
        </section>

        <Card title="Lượt xem mỗi ngày (Cloudflare)" className="stx-span-6">
          <SectionError msg={e.daily} />
          <DailyChart rows={daily} today={today} />
          <p className="cell-muted anx-legend"><i className="anx-key bar" /> Lượt xem <i className="anx-key dot" /> Lượt ghé thăm</p>
        </Card>

        <Card title="Tốc độ trang (Core Web Vitals · p75)" className="stx-span-6">
          <SectionError msg={Object.entries(e).filter(([k]) => k.startsWith('vitals')).map(([, v]) => v)[0]} />
          <div className="anx-vitals">
            {VITALS.map((v) => {
              const val = data.vitals?.[v.key];
              const raw = val?.p75;
              const ms = raw == null ? null : v.unit === 'ms' ? toMs(raw) : raw;
              const level = ms == null ? 'none' : ms <= v.good ? 'good' : ms > v.poor ? 'poor' : 'mid';
              return (
                <div key={v.key} className={`anx-vital is-${level}`}>
                  <span className="anx-vital-name">{v.name}</span>
                  <strong>{raw == null ? '–' : vitalText(v.unit, raw)}</strong>
                  <span className="anx-vital-tag">{{ good: 'Tốt', mid: 'Cần cải thiện', poor: 'Chậm', none: 'Chưa có dữ liệu' }[level]}</span>
                  <small>{v.hint}</small>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Trang được xem nhiều" className="stx-span-3">
          <SectionError msg={e.paths} />
          <Bars items={share(data.paths)} />
        </Card>
        <Card title="Đến từ đâu" className="stx-span-3">
          <SectionError msg={e.referrers} />
          <Bars items={share(data.referrers.map((r) => ({ ...r, name: r.name === '(không rõ)' ? 'Gõ trực tiếp / ứng dụng' : r.name })))} />
        </Card>
        <Card title="Quốc gia" className="stx-span-2">
          <SectionError msg={e.countries} />
          <Bars items={share(data.countries)} />
        </Card>
        <Card title="Trình duyệt" className="stx-span-2">
          <SectionError msg={e.browsers} />
          <Bars items={share(data.browsers)} />
        </Card>
        <Card title="Hệ điều hành" className="stx-span-2">
          <SectionError msg={e.os} />
          <Bars items={share(data.os)} />
        </Card>
        <Card title="Thiết bị" className="stx-span-6">
          <SectionError msg={e.devices} />
          <Bars items={share(data.devices.map((d) => ({ ...d, name: DEVICE[d.name] ?? d.name })))} />
        </Card>
      </div>
    </section>
  );
};

export default CloudflarePanel;
