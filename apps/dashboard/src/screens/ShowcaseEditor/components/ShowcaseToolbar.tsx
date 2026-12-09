import { FiPlus } from 'react-icons/fi';
import type { ShowcaseItemMode } from './CardEditModal';

export type MinistrySubTab = 'cards' | 'duties';

type ShowcaseToolbarProps = {
  /** Màn hình cố định 1 loại (route /sinh-hoat hoặc /muc-vu); bỏ trống = có tab chuyển. */
  mode?: ShowcaseItemMode;
  activeTab: ShowcaseItemMode;
  onTab: (tab: ShowcaseItemMode) => void;
  subTab: MinistrySubTab;
  onSubTab: (tab: MinistrySubTab) => void;
  counts: { ministry: number; schedule: number; duties: number };
  onAdd: () => void;
  onAddDuty: () => void;
};

/** Hàng tab + nút "Thêm …" phía trên lưới thẻ. */
const ShowcaseToolbar = ({ mode, activeTab, onTab, subTab, onSubTab, counts, onAdd, onAddDuty }: ShowcaseToolbarProps) => {
  const tab = <T extends string>(active: T, value: T, label: string, onClick: (v: T) => void) => (
    <button type="button" className={active === value ? 'active' : undefined} onClick={() => onClick(value)}>
      {label}
    </button>
  );
  const duties = mode === 'ministry' && subTab === 'duties';

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      {!mode ? (
        <div className="segmented" role="tablist">
          {tab(activeTab, 'ministry', `Các mảng Mục vụ (${counts.ministry})`, onTab)}
          {tab(activeTab, 'schedule', `Nhịp sinh hoạt mỗi tuần (${counts.schedule})`, onTab)}
        </div>
      ) : mode === 'ministry' ? (
        <div className="segmented" role="tablist">
          {tab(subTab, 'cards', `Các mảng Mục vụ (${counts.ministry})`, onSubTab)}
          {tab(subTab, 'duties', `Cơ sở & Ban ngành đồng hành (${counts.duties})`, onSubTab)}
        </div>
      ) : (
        <div className="cell-muted" style={{ fontSize: '0.88rem' }}>
          Đang hiển thị <strong>{counts.schedule}</strong> thẻ nhịp sinh hoạt
        </div>
      )}

      <button type="button" className="btn btn-primary" onClick={duties ? onAddDuty : onAdd}>
        <FiPlus /> {duties ? 'Thêm cơ sở / dịch vụ' : activeTab === 'ministry' ? 'Thêm mảng mục vụ' : 'Thêm buổi sinh hoạt'}
      </button>
    </div>
  );
};

export default ShowcaseToolbar;
