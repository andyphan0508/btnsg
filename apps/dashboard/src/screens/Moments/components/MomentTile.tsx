import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { getIsoWeekInfo } from '@btnsg/shared';
import type { Moment } from '../../../api/momentsApi';

export const programLabelOf = (m: Moment) => m.programTitle || m.album || 'Chưa gắn chương trình';

export type MomentTileActions = {
  onOpen: (moment: Moment) => void;
  onToggle: (moment: Moment) => void;
  onTag: (tag: string) => void;
  onDelete: (moment: Moment) => void;
};

type MomentTileProps = MomentTileActions & { moment: Moment; selected: boolean; deleting: boolean };

/** Một ô ảnh trong thư viện: ảnh nhỏ, chú thích, tag, nút phân loại / xóa. */
const MomentTile = ({ moment, selected, deleting, onOpen, onToggle, onTag, onDelete }: MomentTileProps) => {
  const weekInfo = getIsoWeekInfo(moment.takenOn);
  const name = moment.caption || programLabelOf(moment);
  return (
    <div className={`moment-tile${selected ? ' is-selected' : ''}`}>
      <div className="moment-tile-media">
        <button type="button" className="moment-tile-open" onClick={() => onOpen(moment)} aria-label={`Xem và chỉnh sửa ${name}`}>
          <img src={moment.thumbUrl} alt={name} loading="lazy" />
        </button>
        <label className="moment-tile-check" title="Chọn ảnh này">
          <input type="checkbox" checked={selected} onChange={() => onToggle(moment)} />
        </label>
      </div>

      <div className="moment-tile-body">
        <div className="moment-tile-title" title={name}>
          {name}
        </div>
        <div className="moment-tile-sub">
          {weekInfo ? `Tuần ${weekInfo.week}/${weekInfo.year}` : moment.takenOn || 'Chưa rõ ngày'}
          {moment.album && ` · ${moment.album}`}
        </div>
        {moment.tags.length > 0 ? (
          <div className="moment-tile-tags">
            {moment.tags.slice(0, 3).map((tag) => (
              <button key={tag} type="button" className="moment-tag-pill" onClick={() => onTag(tag)}>
                #{tag}
              </button>
            ))}
            {moment.tags.length > 3 && <span className="cell-muted">+{moment.tags.length - 3}</span>}
          </div>
        ) : (
          <span className="cell-muted" style={{ fontSize: '0.72rem' }}>Chưa gắn tag</span>
        )}
      </div>

      <div className="moment-tile-foot">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpen(moment)}>
          <FiEdit2 /> Phân loại
        </button>
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Xóa ảnh" disabled={deleting} onClick={() => onDelete(moment)}>
          <FiTrash2 />
        </button>
      </div>
    </div>
  );
};

export default MomentTile;
