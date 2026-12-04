import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DailyRow } from '../../lib/analytics';

export const num = (n: number) => (n ?? 0).toLocaleString('vi-VN');
export const pct = (r: number) => `${(r * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

export const Card = ({ title, className = '', children }: { title: ReactNode; className?: string; children: ReactNode }) => (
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

/** Bề ngang thật của khung (px) — SVG vẽ đúng 1 đơn vị = 1px nên chữ trục không phóng to theo màn hình. */
const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
};

/** Cột = lượt xem, đường = lượt truy cập. */
export const DailyChart = ({ rows, today, height = 220 }: { rows: DailyRow[]; today: string; height?: number }) => {
  const [ref, W] = useWidth();
  const H = height, L = 34, R = 20, T = 10, B = 26;
  const ticks = niceTicks(Math.max(...rows.map((r) => Math.max(r.views, r.sessions)), 1));
  const top = ticks[ticks.length - 1];
  const iw = W - L - R, ih = H - T - B;
  const slot = iw / Math.max(rows.length, 1);
  const bw = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => T + ih - (v / top) * ih;
  const x = (i: number) => L + slot * i + slot / 2;
  const total = rows.reduce((s, r) => s + r.views, 0);
  // Nhãn ngày cách nhau tối thiểu ~70px.
  const every = Math.max(1, Math.ceil(70 / slot));
  const label = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.sessions).toFixed(1)}`).join(' ');
  return (
    <div ref={ref} className="anx-chart-box">
      <svg className="anx-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Lượt xem mỗi ngày trong ${rows.length} ngày, tổng ${num(total)} lượt`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="anx-grid" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="anx-axis">{num(t)}</text>
          </g>
        ))}
        {rows.map((r, i) => (
          <rect key={r.day} x={x(i) - bw / 2} y={y(r.views)} width={bw} height={Math.max(0, T + ih - y(r.views))} rx={3} className={r.day === today ? 'anx-bar is-today' : 'anx-bar'}>
            <title>{`${label(r.day)}: ${num(r.views)} lượt xem, ${num(r.sessions)} lượt truy cập`}</title>
          </rect>
        ))}
        <path d={line} className="anx-line" fill="none" />
        {slot >= 10 && rows.map((r, i) => <circle key={r.day} cx={x(i)} cy={y(r.sessions)} r={2.5} className="anx-dot" />)}
        {rows.map((r, i) => (i % every === (rows.length - 1) % every ? (
          <text key={r.day} x={x(i)} y={H - 6} textAnchor="middle" className="anx-axis">{label(r.day)}</text>
        ) : null))}
      </svg>
    </div>
  );
};

export const Bars = ({ items }: { items: { name: string; value: number; share: number }[] }) => (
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
