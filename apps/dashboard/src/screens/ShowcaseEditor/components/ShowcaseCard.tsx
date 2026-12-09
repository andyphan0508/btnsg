import { FiArrowDown, FiArrowUp, FiEdit2, FiImage, FiTrash2, FiUploadCloud } from 'react-icons/fi';
import type { SiteRecord } from '@btnsg/shared';
import type { ShowcaseItemMode } from './CardEditModal';

type ShowcaseCardProps = {
  item: SiteRecord;
  tab: ShowcaseItemMode;
  preview: { url: string; badge: string };
  isFirst: boolean;
  isLast: boolean;
  /** Có Supabase thì hiện nút tải ảnh / chọn từ mục Ảnh. */
  canChangeImage: boolean;
  onEdit: () => void;
  onUpload: () => void;
  onPickImage: () => void;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
};

/** Thẻ xem trước 1 buổi sinh hoạt / mảng mục vụ, giống trên trang chủ, kèm nút sửa / đổi ảnh / đổi thứ tự. */
const ShowcaseCard = ({ item, tab, preview, isFirst, isLast, canChangeImage, onEdit, onUpload, onPickImage, onMove, onDelete }: ShowcaseCardProps) => {
  const ministry = tab === 'ministry';
  const title = String((ministry ? item.title : item.what) || '(Chưa đặt tên)');
  const sub = String((ministry ? item.desc : item.note) || '');
  const eyebrow = ministry ? String(item.kind || 'Mục vụ') : `${String(item.day || '')} · ${String(item.time || '')}`;
  const linkTarget = String(item.link || '').trim() || (ministry ? '/muc-vu' : '/sinh-hoat');

  return (
    <article className="showcase-card">
      <div className="showcase-card-cover">
        {preview.url ? (
          <img src={preview.url} alt={title} loading="lazy" />
        ) : (
          <div className="showcase-card-empty">
            <FiImage size={26} />
          </div>
        )}
        <div className="showcase-card-scrim">
          <span className="showcase-card-eyebrow">{eyebrow}</span>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        <span className="showcase-card-badge">
          {preview.badge} · → {linkTarget}
        </span>
      </div>

      <div className="showcase-card-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={onEdit}>
          <FiEdit2 /> Sửa & đổi ảnh
        </button>
        {canChangeImage && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" title="Tải ảnh mới từ máy" onClick={onUpload}>
              <FiUploadCloud />
            </button>
            <button type="button" className="btn btn-ghost btn-sm" title="Chọn từ mục Ảnh" onClick={onPickImage}>
              <FiImage />
            </button>
          </>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
          <button type="button" className="btn btn-ghost btn-sm" disabled={isFirst} aria-label="Di chuyển lên" onClick={() => onMove(-1)}>
            <FiArrowUp />
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={isLast} aria-label="Di chuyển xuống" onClick={() => onMove(1)}>
            <FiArrowDown />
          </button>
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Xóa" onClick={onDelete}>
            <FiTrash2 />
          </button>
        </div>
      </div>
    </article>
  );
};

export default ShowcaseCard;
