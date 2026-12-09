import { FiFileText, FiMusic } from 'react-icons/fi';
import { toSiteImageUrl, type SiteRecord } from '@btnsg/shared';

/** Cột phải: xem trước khối Chủ đề năm và sheet nhạc như trên web. */
const ThemePreview = ({ draft }: { draft: SiteRecord }) => {
  const sheetRaw = String(draft.songSheetUrl ?? '').trim();
  const sheetPreviewUrl = toSiteImageUrl(draft.songSheetUrl, 1200);
  return (
    <aside className="card theme-preview-card">
      <div className="card-title">Xem trước trên Trang Chủ đề năm</div>
      <div className="theme-preview-box">
        <span className="badge badge-brand">{String(draft.eyebrow || 'Chủ đề năm')}</span>
        <h3 className="theme-preview-title">{String(draft.title || '(Chưa nhập chủ đề)')}</h3>
        <blockquote className="theme-preview-verse">
          “{String(draft.verse || '')}”
          <footer>— {String(draft.ref || '')}</footer>
        </blockquote>
        <div className="theme-preview-song-pill">
          <FiMusic size={14} />
          <span>
            Bài hát: <strong>{String(draft.song || 'Chưa đặt')}</strong>
          </span>
        </div>
      </div>

      <div className="card-title" style={{ marginTop: 18 }}>
        <FiFileText style={{ verticalAlign: '-2px', marginRight: 6 }} />
        Xem trước Sheet bài hát
      </div>
      {sheetPreviewUrl && !/\.pdf(\?|$|#)/i.test(sheetRaw) ? (
        <img src={sheetPreviewUrl} alt="Sheet nhạc" className="sheet-preview-box" />
      ) : sheetRaw ? (
        <div className="empty" style={{ padding: 18 }}>
          <strong>Đã gắn link Sheet</strong>
          <span style={{ wordBreak: 'break-all' }}>{sheetRaw}</span>
        </div>
      ) : (
        <div className="empty" style={{ padding: 18 }}>
          <strong>Chưa có sheet nhạc</strong>
          <span>Tải ảnh bản nhạc hoặc dán link PDF / Google Drive ở bên trái.</span>
        </div>
      )}
    </aside>
  );
};

export default ThemePreview;
