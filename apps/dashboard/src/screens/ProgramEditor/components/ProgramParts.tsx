import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import { PROGRAM_ITEM_KIND_LABELS, type ProgramItem, type ProgramItemKind } from '@btnsg/shared';
import Field from '../../../components/Field';
import { formatDate } from '../../../utils/format';
import ProgramItemCard from './ProgramItemCard';

/** Địa chỉ OpenPresenter gọi để tải chương trình đã công bố. */
const SYNC_URL = `${window.location.origin}/api/program`;

export type ProgramDraft = { date: string; title: string; items: ProgramItem[]; published: boolean };
export type ProgramMessage = { ok: boolean; text: string };

export const ProgramHeader = ({ isNew, date, published }: { isNew: boolean; date: string; published: boolean }) => (
  <div className="page-head">
    <div>
      <Link to="/chuong-trinh" className="program-back"><FiArrowLeft /> Tất cả chương trình</Link>
      <h2>
        {isNew ? 'Chương trình mới' : `Chương trình ${formatDate(date)}`}{' '}
        <span className={`badge ${published ? 'badge-green' : 'badge-grey'}`}>
          {published ? 'Đã công bố' : isNew ? 'Chưa lưu' : 'Nháp'}
        </span>
      </h2>
      <p className="page-sub">Điền từng mục theo thứ tự buổi nhóm. Thánh Ca chỉ cần chọn số bài.</p>
    </div>
  </div>
);

type ItemsProps = {
  items: ProgramItem[];
  onChange: (index: number, item: ProgramItem) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onRemove: (index: number) => void;
  onAdd: (kind: ProgramItemKind) => void;
};

export const ProgramItemList = ({ items, onChange, onMove, onRemove, onAdd }: ItemsProps) => (
  <div>
    <ol className="program-items">
      {items.map((item, index) => (
        <ProgramItemCard
          key={item.id}
          item={item}
          index={index}
          isFirst={index === 0}
          isLast={index === items.length - 1}
          onChange={(next) => onChange(index, next)}
          onMove={(dir) => onMove(index, dir)}
          onRemove={() => onRemove(index)}
        />
      ))}
    </ol>
    <div className="program-add">
      {(Object.keys(PROGRAM_ITEM_KIND_LABELS) as ProgramItemKind[]).map((kind) => (
        <button key={kind} type="button" className="btn btn-outline" onClick={() => onAdd(kind)}>
          + {PROGRAM_ITEM_KIND_LABELS[kind]}
        </button>
      ))}
    </div>
  </div>
);

type AsideProps = {
  draft: ProgramDraft;
  isNew: boolean;
  isDirty: boolean;
  message: ProgramMessage | null;
  onUpdate: (patch: Partial<ProgramDraft>) => void;
  onRemove: () => void;
};

export const ProgramAside = ({ draft, isNew, isDirty, message, onUpdate, onRemove }: AsideProps) => (
  <aside className="card program-aside">
    <Field label="Ngày *">
      <input type="date" className="input" value={draft.date} onChange={(e) => onUpdate({ date: e.target.value })} />
    </Field>
    <Field label="Tiêu đề">
      <input className="input" placeholder="Trống: “Chúa Nhật dd/mm/yyyy”" value={draft.title} onChange={(e) => onUpdate({ title: e.target.value })} />
    </Field>
    {isDirty && (
      <div className="program-status">
        <span className="badge badge-amber">Có thay đổi chưa lưu</span>
      </div>
    )}
    {message && <div className={message.ok ? 'program-ok' : 'form-error'}>{message.text}</div>}
    {!isNew && <button type="button" className="btn btn-danger" onClick={onRemove}>Xoá chương trình</button>}
    <p className="cell-muted program-hint">
      OpenPresenter tải bản đã công bố qua <code>{SYNC_URL}</code>
    </p>
  </aside>
);

export const ProgramSaveBar = ({ saving, onSave }: { saving: boolean; onSave: (publish: boolean) => void }) => (
  <div className="sticky-actions">
    <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => onSave(false)}>Lưu nháp</button>
    <button type="button" className="btn btn-primary" disabled={saving} onClick={() => onSave(true)}>
      {saving ? 'Đang lưu…' : 'Lưu & công bố'}
    </button>
    <span className="save-hint">Đã công bố: hiện trên OpenPresenter. Nháp: chỉ lưu, chưa trình chiếu.</span>
  </div>
);
