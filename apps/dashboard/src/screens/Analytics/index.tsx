import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../../lib/supabase';
import { fillDays, formatDuration, groupReferrers, pageName, vnDay, type DailyRow, type ReferrerRow } from '../../lib/analytics';
import SubNav, { STATS_SUBNAV } from '../../ui/SubNav';
import LoadingState from '../../ui/LoadingState';

type Summary = {
  days: number;
  totals: { views: number; sessions: number; avg_session_sec: number; avg_view_sec: number; bounce_rate: number };
  daily: DailyRow[];
  pages: { path: string; views: number; avg_sec: number; exits: number; exit_rate: number; bounces: number }[];
  leave_buckets: { ord: number; views: number }[];
  referrers: ReferrerRow[];
  devices: { device: string; sessions: number }[];
};

const RANGES = [7, 30, 90];
const KEY = 'btnsg-analytics-days';
const BUCKETS = ['Dưới 10 giây', '10–30 giây', '30–60 giây', '1–3 phút', 'Trên 3 phút'];
const DEVICES: Record<string, string> = { mobile: 'Điện thoại', tablet: 'Máy tính bảng', desktop: 'Máy tính' };
const num = (n: number) => (n ?? 0).toLocaleString('vi-VN');
const pct = (r: number) => `${(r * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
/** Số đã là phần trăm (bounce_rate, exit_rate từ SQL) — không nhân 100 nữa. */
const pctNum = (n: number) => `${Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

const readDays = () => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return RANGES.includes(v) ? v : 30;
  } catch {
    return 30;
  }
};

const Card = ({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) => (
  <section className={`card stx-card ${className}`}>
    <h3 className="stx-card-title">{title}</h3>
    {children}
  </section>
);

const niceTicks = (max: number): number[] => {
  const raw = max / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  // Lượt xem là số nguyên → bước tối thiểu 1; có 2,5 để trục không cao gấp đôi dữ liệu.
  const step = Math.max(1, Math.ceil(([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag));
  return [0, step, step * 2, step * 3];
};

const DailyChart = ({ rows, today }: { rows: DailyRow[]; today: string }) => {
  const W = 720, H = 220, L = 38, R = 8, T = 10, B = 24;
  const ticks = niceTicks(Math.max(...rows.map((r) => Math.max(r.views, r.sessions)), 1));
  const top = ticks[ticks.length - 1];
  const iw = W - L - R, ih = H - T - B;
  const slot = iw / rows.length;
  const bw = Math.max(2, slot * 0.68);
  const y = (v: number) => T + ih - (v / top) * ih;
  const x = (i: number) => L + slot * i + slot / 2;
  const total = rows.reduce((s, r) => s + r.views, 0);
  const every = rows.length > 40 ? 14 : 7;
  const label = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.sessions).toFixed(1)}`).join(' ');
  return (
    <svg className="anx-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Lượt xem mỗi ngày trong ${rows.length} ngày, tổng ${num(total)} lượt`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="anx-grid" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" className="anx-axis">{num(t)}</text>
        </g>
      ))}
      {rows.map((r, i) => (
        <rect key={r.day} x={x(i) - bw / 2} y={y(r.views)} width={bw} height={Math.max(0, T + ih - y(r.views))} rx={1.5} className={r.day === today ? 'anx-bar is-today' : 'anx-bar'}>
          <title>{`${label(r.day)}: ${num(r.views)} lượt xem, ${num(r.sessions)} lượt truy cập`}</title>
        </rect>
      ))}
      <path d={line} className="anx-line" fill="none" />
      {rows.length <= 31 && rows.map((r, i) => <circle key={r.day} cx={x(i)} cy={y(r.sessions)} r={2} className="anx-dot" />)}
      {rows.map((r, i) => (i % every === (rows.length - 1) % every ? (
        <text key={r.day} x={x(i)} y={H - 6} textAnchor="middle" className="anx-axis">{label(r.day)}</text>
      ) : null))}
    </svg>
  );
};

const Bars = ({ items }: { items: { name: string; value: number; share: number }[] }) => (
  <div className="anx-list">
    {items.map((it) => (
      <div key={it.name} className="anx-row">
        <div className="anx-row-top">
          <span>{it.name}</span>
          <b>{num(it.value)} <small>({pct(it.share)})</small></b>
        </div>
        <div className="anx-track"><span style={{ width: `${Math.min(100, it.share * 100)}%` }} /></div>
      </div>
    ))}
  </div>
);

const AnalyticsScreen = () => {
  const [days, setDays] = useState(readDays);
  const [data, setData] = useState<Summary | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data: res, error: rpcError, status } = await supabase.rpc('analytics_summary', { days });
    if (rpcError) {
      const missing = rpcError.code === 'PGRST202' || status === 404;
      setNeedsMigration(missing);
      setData(null);
      if (!missing) setError(rpcError.message);
    } else {
      setNeedsMigration(false);
      setData(res as Summary);
    }
    setLoading(false);
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const pick = (n: number) => {
    setDays(n);
    try {
      localStorage.setItem(KEY, String(n));
    } catch {
      /* bỏ qua */
    }
  };

  const today = vnDay(new Date());
  const filled = useMemo(() => (data ? fillDays(data.daily ?? [], days, today) : []), [data, days, today]);
  const refs = useMemo(() => (data ? groupReferrers(data.referrers ?? []) : []), [data]);
  const t = data?.totals;
  const maxViews = Math.max(1, ...(data?.pages ?? []).map((p) => p.views));
  const pages = data ? (showAll ? data.pages : data.pages.slice(0, 15)) : [];
  const bucketViews = BUCKETS.map((_, i) => data?.leave_buckets?.find((b) => b.ord === i + 1)?.views ?? 0);
  const bucketTotal = bucketViews.reduce((a, b) => a + b, 0) || 1;
  const refTotal = refs.reduce((a, r) => a + r.sessions, 0) || 1;
  const devTotal = (data?.devices ?? []).reduce((a, d) => a + d.sessions, 0) || 1;

  return (
    <div className="stx anx">
      <div className="page-head">
        <div>
          <h2>Lượt xem</h2>
          <div className="page-sub">Người xem vào trang nào, ở lại bao lâu, rời đi lúc nào. Không dùng cookie, không lưu IP.</div>
        </div>
        <div className="anx-tools">
          <div className="segmented" role="group" aria-label="Khoảng thời gian">
            {RANGES.map((n) => (
              <button key={n} type="button" className={n === days ? 'active' : ''} aria-pressed={n === days} onClick={() => pick(n)}>
                {n} ngày
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
            {loading ? 'Đang tải…' : 'Làm mới'}
          </button>
        </div>
      </div>

      <SubNav items={STATS_SUBNAV} />

      {loading && !data && <LoadingState />}
      {error && <div className="form-error">{error}</div>}
      {needsMigration && (
        <div className="card">
          <p className="cell-muted">Chạy migration supabase/migrations/0014_page_views.sql trong Supabase SQL Editor để bật thống kê truy cập.</p>
        </div>
      )}

      {data && t && (
        t.views === 0 ? (
          <div className="card"><p className="cell-muted">Chưa có lượt xem nào trong khoảng này — số liệu xuất hiện sau khi có người vào website.</p></div>
        ) : (
          <div className="stx-bento">
            <section className="card stx-card stx-span-6">
              <div className="stx-stats anx-kpi">
                <div className="stx-stat"><strong>{num(t.views)}</strong><span>Lượt xem</span></div>
                <div className="stx-stat"><strong>{num(t.sessions)}</strong><span>Lượt truy cập</span></div>
                <div className="stx-stat"><strong>{formatDuration(t.avg_view_sec)}</strong><span>Thời gian xem TB / trang</span></div>
                <div className="stx-stat"><strong>{formatDuration(t.avg_session_sec)}</strong><span>Thời gian TB / lượt truy cập</span></div>
                <div className="stx-stat"><strong>{pctNum(t.bounce_rate)}</strong><span>Tỉ lệ thoát</span><em>xem 1 trang rồi rời</em></div>
              </div>
            </section>

            <Card title="Lượt xem mỗi ngày" className="stx-span-6">
              <DailyChart rows={filled} today={today} />
              <p className="cell-muted anx-legend"><i className="anx-key bar" /> Lượt xem <i className="anx-key dot" /> Lượt truy cập</p>
            </Card>

            <Card title="Trang được xem nhiều" className="stx-span-6">
              <div className="anx-scroll">
                <table className="data-table anx-table">
                  <thead>
                    <tr><th>Trang</th><th>Lượt xem</th><th>Xem TB</th><th>Rời trang ở đây</th><th>Thoát</th></tr>
                  </thead>
                  <tbody>
                    {pages.map((p) => (
                      <tr key={p.path}>
                        <td>
                          <div>{pageName(p.path)}</div>
                          <div className="cell-muted anx-path">{p.path}</div>
                        </td>
                        <td className="anx-views">
                          <b>{num(p.views)}</b>
                          <span className="anx-track"><span style={{ width: `${(p.views / maxViews) * 100}%` }} /></span>
                        </td>
                        <td>{formatDuration(p.avg_sec)}</td>
                        <td>{pctNum(p.exit_rate)}</td>
                        <td>{num(p.bounces)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.pages.length > 15 && (
                <button type="button" className="btn btn-outline anx-more" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Thu gọn' : `Xem tất cả (${data.pages.length})`}
                </button>
              )}
            </Card>

            <Card title="Ở lại bao lâu trước khi rời" className="stx-span-3">
              <Bars items={BUCKETS.map((name, i) => ({ name, value: bucketViews[i], share: bucketViews[i] / bucketTotal }))} />
            </Card>

            <Card title="Đến từ đâu" className="stx-span-3">
              <Bars items={refs.slice(0, 8).map((r) => ({ name: r.host, value: r.sessions, share: r.sessions / refTotal }))} />
            </Card>

            <Card title="Thiết bị" className="stx-span-6">
              <div className="anx-stack" role="img" aria-label={(data.devices ?? []).map((d) => `${DEVICES[d.device] ?? d.device} ${pct(d.sessions / devTotal)}`).join(', ')}>
                {(data.devices ?? []).map((d) => (
                  <span key={d.device} className={`anx-dev-${d.device}`} style={{ width: `${(d.sessions / devTotal) * 100}%` }} />
                ))}
              </div>
              <div className="anx-devices">
                {(data.devices ?? []).map((d) => (
                  <span key={d.device}><i className={`anx-key anx-dev-${d.device}`} /> {DEVICES[d.device] ?? d.device} <b>{pct(d.sessions / devTotal)}</b> <small>({num(d.sessions)})</small></span>
                ))}
              </div>
            </Card>
          </div>
        )
      )}
    </div>
  );
};

export default AnalyticsScreen;
