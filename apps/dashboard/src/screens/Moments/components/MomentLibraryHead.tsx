import { FiCheckSquare } from 'react-icons/fi';

export type GroupMode = 'grid' | 'week' | 'program';

const GROUP_MODES: [GroupMode, string][] = [
  ['grid', 'Lưới'],
  ['week', 'Theo tuần'],
  ['program', 'Theo chương trình'],
];

type MomentLibraryHeadProps = {
  visible: number;
  total: number;
  selected: number;
  groupMode: GroupMode;
  onGroupMode: (mode: GroupMode) => void;
  /** Chọn hết ảnh đang hiện, hoặc bỏ chọn khi đã chọn hết. */
  onToggleAll: () => void;
};

/** Đầu khối thư viện: số ảnh, nút chọn tất cả, kiểu gom nhóm. */
const MomentLibraryHead = ({ visible, total, selected, groupMode, onGroupMode, onToggleAll }: MomentLibraryHeadProps) => {
  const allSelected = selected === visible;
  return (
    <div style={styles.head}>
      <div className="card-title" style={{ margin: 0 }}>
        Thư viện · {visible} / {total} ảnh
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {visible > 0 && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onToggleAll}>
            <FiCheckSquare /> {allSelected ? 'Bỏ chọn tất cả' : `Chọn tất cả (${visible})`}
          </button>
        )}
        <div className="segmented" role="group" aria-label="Chế độ gom nhóm">
          {GROUP_MODES.map(([mode, label]) => (
            <button key={mode} type="button" className={groupMode === mode ? 'active' : undefined} onClick={() => onGroupMode(mode)}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MomentLibraryHead;

const styles = {
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap' as const,
    marginBottom: 12,
  },
};
