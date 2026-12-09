import { useState, type ReactNode } from 'react';
import { formatDuration, pageName } from '../../../lib/analytics';
import { num } from '../../../utils/format';
import Card from '../../../components/StatCard';
import { pct } from './charts';
import { DEVICES, pctNum, type DeviceRow, type PageRow, type Summary } from '../analyticsModel';

export const AnalyticsNotice = ({ children }: { children: ReactNode }) => (
  <div className="card">
    <p className="cell-muted">{children}</p>
  </div>
);

export const AnalyticsKpis = ({ totals: t }: { totals: Summary['totals'] }) => (
  <section className="card stx-card stx-span-6">
    <div className="stx-stats anx-kpi">
      <div className="stx-stat"><strong>{num(t.views)}</strong><span>Lượt xem</span></div>
      <div className="stx-stat"><strong>{num(t.sessions)}</strong><span>Lượt truy cập</span></div>
      <div className="stx-stat"><strong>{formatDuration(t.avg_view_sec)}</strong><span>Thời gian xem TB / trang</span></div>
      <div className="stx-stat"><strong>{formatDuration(t.avg_session_sec)}</strong><span>Thời gian TB / lượt truy cập</span></div>
      <div className="stx-stat"><strong>{pctNum(t.bounce_rate)}</strong><span>Tỉ lệ thoát</span><em>xem 1 trang rồi rời</em></div>
    </div>
  </section>
);

const PAGE_LIMIT = 15;

export const TopPagesCard = ({ pages: all }: { pages: PageRow[] }) => {
  const [showAll, setShowAll] = useState(false);
  const maxViews = Math.max(1, ...all.map((p) => p.views));
  const pages = showAll ? all : all.slice(0, PAGE_LIMIT);
  return (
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
      {all.length > PAGE_LIMIT && (
        <button type="button" className="btn btn-outline anx-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Thu gọn' : `Xem tất cả (${all.length})`}
        </button>
      )}
    </Card>
  );
};

export const DevicesCard = ({ devices }: { devices: DeviceRow[] }) => {
  const total = devices.reduce((a, d) => a + d.sessions, 0) || 1;
  return (
    <Card title="Thiết bị" className="stx-span-6">
      <div className="anx-stack" role="img" aria-label={devices.map((d) => `${DEVICES[d.device] ?? d.device} ${pct(d.sessions / total)}`).join(', ')}>
        {devices.map((d) => (
          <span key={d.device} className={`anx-dev-${d.device}`} style={{ width: `${(d.sessions / total) * 100}%` }} />
        ))}
      </div>
      <div className="anx-devices">
        {devices.map((d) => (
          <span key={d.device}><i className={`anx-key anx-dev-${d.device}`} /> {DEVICES[d.device] ?? d.device} <b>{pct(d.sessions / total)}</b> <small>({num(d.sessions)})</small></span>
        ))}
      </div>
    </Card>
  );
};
