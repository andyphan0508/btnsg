import { Link } from 'react-router-dom';
import type { StorageUsage } from '../../../lib/images';
import { pct } from '../../../utils/format';

const health = (ratio: number) => (ratio >= 0.95 ? 'đầy' : ratio >= 0.8 ? 'sắp đầy' : 'ổn');

type Props = {
  loading: boolean;
  r2: StorageUsage | null | undefined;
  dbRatio: number | null | undefined;
  views7: number | null | undefined;
};

const HomeHealth = ({ loading, r2, dbRatio, views7 }: Props) => (
  <Link to="/tong-quan" className="home-health">
    {r2 && (
      <span>
        Kho ảnh <b>{pct(r2.bytes / r2.limitBytes)} · {health(r2.bytes / r2.limitBytes)}</b>
      </span>
    )}
    {dbRatio != null && (
      <span>
        Dữ liệu <b>{pct(dbRatio)} · {health(dbRatio)}</b>
      </span>
    )}
    {views7 != null && (
      <span>
        7 ngày qua <b>{views7.toLocaleString('vi-VN')} lượt xem</b>
      </span>
    )}
    {loading && <span>Đang đọc số liệu…</span>}
    <em>Xem chi tiết →</em>
  </Link>
);

export default HomeHealth;
