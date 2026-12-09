import { Link } from 'react-router-dom';
import { num, pct } from '../../../utils/format';
import { BADGE, fmt, type Level } from '../statsModel';

/** Vòng đo dung lượng R2: vùng xanh / vàng (80%) / đỏ (95%), vạch đỏ ở mốc dừng. */
export const Gauge = ({ ratio, caption }: { ratio: number; caption: string }) => {
  const shown = Math.min(100, Math.max(ratio * 100, 1.2)); // luôn thấy một vệt dù mới dùng 0,1%
  const ring = { cx: 80, cy: 80, r: 64, fill: 'none', pathLength: 100, transform: 'rotate(-90 80 80)' };
  return (
    <svg className="stx-gauge" viewBox="0 0 160 160" role="img" aria-label={`Đã dùng ${pct(ratio)}, ${caption}; tải lên tự dừng ở 95%`}>
      <circle {...ring} className="stx-zone-ok" strokeWidth={14} />
      <circle {...ring} className="stx-zone-warn" strokeWidth={14} strokeDasharray="15 85" strokeDashoffset={-80} />
      <circle {...ring} className="stx-zone-stop" strokeWidth={14} strokeDasharray="5 95" strokeDashoffset={-95} />
      <circle {...ring} className="stx-gauge-fill" strokeWidth={6} strokeDasharray={`${shown} ${100 - shown}`} strokeLinecap="round" />
      <line x1="80" y1="9" x2="80" y2="25" className="stx-gauge-stop" strokeWidth={2.5} transform="rotate(342 80 80)" />
      <text x="80" y="78" textAnchor="middle" className="stx-gauge-value">{pct(ratio)}</text>
      <text x="80" y="98" textAnchor="middle" className="stx-gauge-caption">{caption}</text>
    </svg>
  );
};

/** Thanh hạn mức có vùng ngưỡng (bullet chart): mốc dừng luôn nhìn thấy kể cả khi mới dùng rất ít. */
export const Quota = ({ label, used, limit }: { label: string; used: number; limit: number }) => {
  const ratio = used / limit;
  return (
    <div className="stx-quota">
      <div className="stx-quota-top">
        <span>{label}</span>
        <b>
          {fmt(used)} / {fmt(limit)}
        </b>
      </div>
      <div className="stx-bullet" role="img" aria-label={`${label}: ${pct(ratio)} của ${fmt(limit)}`}>
        <span className="stx-bullet-fill" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        <span className="stx-bullet-stop" />
      </div>
    </div>
  );
};

export const Stat = ({ value, label, hint, to }: { value: number; label: string; hint?: string; to?: string }) => {
  const body = (
    <>
      <strong>{num(value)}</strong>
      <span>{label}</span>
      {hint && <em>{hint}</em>}
    </>
  );
  return to ? (
    <Link to={to} className="stx-stat">
      {body}
    </Link>
  ) : (
    <div className="stx-stat">{body}</div>
  );
};

export const LevelBadge = ({ level }: { level: Level }) => <span className={`badge ${BADGE[level].className}`}>{BADGE[level].label}</span>;

export const StatsFootnote = () => (
  <p className="cell-muted stx-foot">
    Băng thông và số lượt truy cập không đọc được từ đây — xem ở{' '}
    <a href="https://supabase.com/dashboard/project/_/usage" target="_blank" rel="noopener noreferrer">
      Supabase · Usage
    </a>{' '}
    và{' '}
    <a href="https://dash.cloudflare.com/?to=/:account/r2/overview" target="_blank" rel="noopener noreferrer">
      Cloudflare · R2
    </a>
    .
  </p>
);
