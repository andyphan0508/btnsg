import { FiFilm } from 'react-icons/fi';
import type { ParsedVideoEmbed } from '@btnsg/shared';
import Modal from '../../../components/Modal';
import Field from '../../../components/Field';
import { IFRAME_ALLOW, VIDEO_CATEGORIES, type VideoItem } from '../videoModel';

type VideoEditModalProps = {
  isOpen: boolean;
  isNew: boolean;
  draft: VideoItem;
  /** Link đã nhận diện được (null = chưa hợp lệ). */
  parsed: ParsedVideoEmbed | null;
  saving: boolean;
  onChange: (patch: Partial<VideoItem>) => void;
  onSave: () => void;
  onClose: () => void;
};

/** Đăng / sửa video: dán link → tự nhận iframe, kèm xem trước. */
const VideoEditModal = ({ isOpen, isNew, draft, parsed, saving, onChange, onSave, onClose }: VideoEditModalProps) => (
  <Modal
    size="lg"
    isOpen={isOpen}
    title={isNew ? 'Đăng Video mới (Link → iframe)' : 'Chỉnh sửa Video'}
    onClose={onClose}
    footer={
      <>
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Hủy
        </button>
        <button type="button" className="btn btn-primary" disabled={saving || !parsed || !draft.title.trim()} onClick={onSave}>
          {saving ? 'Đang lưu…' : isNew ? 'Đăng lên Website' : 'Lưu thay đổi'}
        </button>
      </>
    }
  >
    <div className="video-modal-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field
          label={
            <>
              Đường dẫn Video * <span className="cell-muted">(tự nhận diện iframe)</span>
            </>
          }
          style={{ margin: 0 }}
        >
          <input
            className="input"
            value={draft.url}
            placeholder="https://www.youtube.com/watch?v=... hoặc https://www.facebook.com/.../videos/..."
            onChange={(e) => onChange({ url: e.target.value })}
          />
        </Field>

        <Field label="Tiêu đề Video *" style={{ margin: 0 }}>
          <input
            className="input"
            value={draft.title}
            placeholder="VD: Đêm Thờ Phượng Tháng 11 — Nguồn Sáng Giữa Đời"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </Field>

        <div className="video-modal-meta-row">
          <Field label="Chuyên mục" style={{ margin: 0 }}>
            <select className="select" value={draft.category} onChange={(e) => onChange({ category: e.target.value })}>
              {VIDEO_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ngày phát / ghi hình" style={{ margin: 0 }}>
            <input type="date" className="input" value={draft.date} onChange={(e) => onChange({ date: e.target.value })} />
          </Field>
        </div>

        <Field label="Mô tả ngắn" style={{ margin: 0 }}>
          <textarea
            className="textarea"
            rows={3}
            value={draft.description}
            placeholder="Chia sẻ ngắn về bối cảnh chương trình, diễn giả hoặc lời chứng…"
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </Field>

        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', paddingTop: 4 }}>
          <label className="check-inline">
            <input type="checkbox" checked={draft.published} onChange={(e) => onChange({ published: e.target.checked })} />
            <span>Công khai trên Website</span>
          </label>
          <label className="check-inline">
            <input type="checkbox" checked={draft.featured} onChange={(e) => onChange({ featured: e.target.checked })} />
            <span>Ghim nổi bật trên Trang chủ</span>
          </label>
          <label className="check-inline">
            <input
              type="checkbox"
              checked={draft.highlight}
              onChange={(e) => onChange({ highlight: e.target.checked, featured: e.target.checked || draft.featured })}
            />
            <span>Video lớn (hiện to nhất, chỉ 1)</span>
          </label>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="field-label">Xem trước khung nhúng iframe {parsed ? `(${parsed.platformLabel})` : ''}</div>
        {parsed ? (
          <div className={`video-embed-box${parsed.aspect === '9/16' ? ' is-vertical' : ''}`}>
            <iframe src={parsed.embedUrl} title={draft.title || 'Xem trước video'} allow={IFRAME_ALLOW} allowFullScreen />
          </div>
        ) : (
          <div className="video-embed-placeholder">
            <FiFilm size={28} />
            <strong>Chưa có khung xem trước</strong>
            <span>
              {draft.url.trim()
                ? 'Đường dẫn chưa hợp lệ. Hãy kiểm tra lại link YouTube, Facebook, Vimeo, TikTok hoặc Drive.'
                : 'Dán đường dẫn video vào ô bên trái để hệ thống tự động tạo khung iframe tại đây.'}
            </span>
          </div>
        )}
      </div>
    </div>
  </Modal>
);

export default VideoEditModal;
