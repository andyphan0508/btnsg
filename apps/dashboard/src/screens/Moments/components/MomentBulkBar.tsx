import { FiTag, FiTrash2 } from 'react-icons/fi';

type MomentBulkBarProps = {
  count: number;
  deleting: boolean;
  onClassify: () => void;
  onDelete: () => void;
  onClear: () => void;
};

/** Thanh thao tác hàng loạt khi đang chọn ảnh. */
const MomentBulkBar = ({ count, deleting, onClassify, onDelete, onClear }: MomentBulkBarProps) => {
  if (count === 0) return null;
  return (
    <div className="bulk-bar">
      <span>
        Đang chọn <strong>{count}</strong> ảnh
      </span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={onClassify}>
          <FiTag /> Phân loại / Gắn tag ({count})
        </button>
        <button type="button" className="btn btn-danger btn-sm" disabled={deleting} onClick={onDelete}>
          <FiTrash2 /> {deleting ? 'Đang xóa…' : `Xóa (${count})`}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={onClear}>
          Bỏ chọn
        </button>
      </div>
    </div>
  );
};

export default MomentBulkBar;
