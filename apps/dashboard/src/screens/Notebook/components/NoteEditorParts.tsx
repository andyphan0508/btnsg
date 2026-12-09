import { FiArrowLeft, FiCheck, FiExternalLink } from 'react-icons/fi';
import type { Note } from '@btnsg/shared';
import { LANDING_URL } from '../../../api/siteContentApi';

/** Đầu trang có nút quay lại (màn soạn / xem bài). */
export const NoteBackHeader = ({ backLabel, title, onBack }: { backLabel: string; title?: string; onBack: () => void }) => (
  <div className="page-head">
    <div>
      <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px 4px 4px', marginBottom: 8 }} onClick={onBack}>
        <FiArrowLeft /> {backLabel}
      </button>
      {title && <h2>{title}</h2>}
    </div>
  </div>
);

type ActionsProps = { dirty: boolean; saving: boolean; onCancel: () => void; onSave: () => void };

export const NoteEditorActions = ({ dirty, saving, onCancel, onSave }: ActionsProps) => (
  <div className="sticky-actions">
    <span className={dirty ? 'save-state dirty' : 'save-state'}>{dirty ? '● Chưa lưu' : '✓ Đã lưu'}</span>
    <button type="button" className="btn btn-outline" onClick={onCancel}>
      Hủy
    </button>
    <button type="button" className="btn btn-primary" disabled={saving} onClick={onSave}>
      {saving ? 'Đang lưu…' : <><FiCheck /> Lưu</>}
    </button>
  </div>
);

/** Báo vừa lưu; bài giảng công khai thì kèm link xem trên web. */
export const NoteSavedBanner = ({ note }: { note: Note }) => (
  <div className="wp-saved-banner">
    <span>Đã lưu.</span>
    {note.category === 'bai_giang' && note.published && LANDING_URL && (
      <a href={`${LANDING_URL}/bai-giang/${note.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
        <FiExternalLink /> Xem trên web
      </a>
    )}
  </div>
);
