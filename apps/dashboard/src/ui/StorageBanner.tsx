import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStorageUsage, type StorageUsage } from '../lib/images';
import { formatBytes } from '../utils/imageCompress';

const isBlocked = (usage: StorageUsage | null) =>
  Boolean(usage && (usage.bytes >= usage.blockBytes || usage.writes >= usage.writeBlock));

/** true khi Worker đã chặn tải lên (≥95% dung lượng hoặc ≥90% lượt ghi) — dùng để tắt nút tải. */
export const useStorageBlocked = (refreshKey = 0): boolean => {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  useEffect(() => {
    fetchStorageUsage().then(setUsage);
  }, [refreshKey]);
  return isBlocked(usage);
};

export const STORAGE_BLOCKED_TIP = 'Kho ảnh đã đầy 95% — tạm ngừng tải lên. Xem Số liệu → Dung lượng để dọn bớt.';

/**
 * Chỉ hiện khi kho ảnh R2 sắp đầy (≥80%, vàng) hoặc đã chặn tải lên (≥95%, đỏ).
 * Số liệu đầy đủ nằm ở màn hình Tổng quan. Bình thường không hiện gì.
 */
const StorageBanner = ({ refreshKey = 0 }: { refreshKey?: number }) => {
  const [usage, setUsage] = useState<StorageUsage | null>(null);

  useEffect(() => {
    fetchStorageUsage().then(setUsage);
  }, [refreshKey]);

  if (!usage) return null;
  const percent = Math.round((usage.bytes / usage.limitBytes) * 100);
  const blocked = isBlocked(usage);
  if (!blocked && usage.bytes < usage.warnBytes) return null;

  return (
    <div style={{ ...styles.box, ...(blocked ? styles.blocked : styles.warning) }} role="alert">
      <progress max={100} value={Math.min(percent, 100)} style={styles.bar} />
      <span>
        Kho ảnh R2: {formatBytes(usage.bytes)} / {formatBytes(usage.limitBytes)} miễn phí ({percent}%)
        {blocked ? ' — đã tạm ngừng nhận ảnh mới để không phát sinh phí. Hãy xoá bớt ảnh cũ.' : ' — sắp đầy, nên xoá bớt ảnh cũ.'}{' '}
        <Link to="/tong-quan">Xem dung lượng</Link>
      </span>
    </div>
  );
};

export default StorageBanner;

const styles = {
  box: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    padding: '10px 14px',
    fontSize: '0.85rem',
    marginBottom: 16,
  },
  bar: { width: 120, height: 8, flex: 'none' },
  warning: { background: 'rgba(240, 193, 75, 0.18)', color: '#9a7415' },
  blocked: { background: 'rgba(239, 68, 68, 0.14)', color: '#b42318' },
};
