import { RANGES } from '../analyticsModel';

type Props = { days: number; loading: boolean; onPick: (days: number) => void; onRefresh: () => void };

/** Chọn khoảng ngày + nút làm mới ở góc phải tiêu đề. */
const AnalyticsTools = ({ days, loading, onPick, onRefresh }: Props) => (
  <div className="anx-tools">
    <div className="segmented" role="group" aria-label="Khoảng thời gian">
      {RANGES.map((n) => (
        <button key={n} type="button" className={n === days ? 'active' : ''} aria-pressed={n === days} onClick={() => onPick(n)}>
          {n} ngày
        </button>
      ))}
    </div>
    <button type="button" className="btn btn-outline" onClick={onRefresh} disabled={loading}>
      {loading ? 'Đang tải…' : 'Làm mới'}
    </button>
  </div>
);

export default AnalyticsTools;
