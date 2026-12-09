import { FiEdit2, FiExternalLink, FiEye, FiEyeOff, FiPlay, FiShare2, FiStar, FiTrash2 } from 'react-icons/fi';
import { parseVideoEmbed } from '@btnsg/shared';
import { IFRAME_ALLOW, videoPageUrl, type VideoItem } from '../videoModel';

type VideoCardProps = {
  item: VideoItem;
  /** Đã bấm phát thử (thay ảnh bìa bằng iframe). */
  playing: boolean;
  saving: boolean;
  onPlay: () => void;
  onToggle: (field: 'published' | 'featured') => void;
  onHighlight: () => void;
  onShare: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** Thẻ 1 video: khung phát thử, nhãn, nút ghim / video lớn / ẩn hiện / chia sẻ / sửa / xóa. */
const VideoCard = ({ item, playing, saving, onPlay, onToggle, onHighlight, onShare, onEdit, onDelete }: VideoCardProps) => {
  const parsed = parseVideoEmbed(item.url);
  return (
    <article className={`card video-admin-card${item.published ? '' : ' is-hidden-item'}`}>
      <div className={`video-embed-box${parsed?.aspect === '9/16' ? ' is-vertical' : ''}`}>
        {parsed && (playing || !parsed.thumbnailUrl) ? (
          <iframe src={parsed.embedUrl} title={item.title} allow={IFRAME_ALLOW} allowFullScreen loading="lazy" />
        ) : parsed?.thumbnailUrl ? (
          <button type="button" className="video-thumb-btn" onClick={onPlay} aria-label={`Phát thử ${item.title}`}>
            <img src={parsed.thumbnailUrl} alt={item.title} loading="lazy" />
            <span className="video-thumb-play">
              <FiPlay />
            </span>
          </button>
        ) : (
          <div className="video-thumb-fallback">Link chưa đúng định dạng nhúng</div>
        )}
      </div>

      <div className="video-admin-body">
        <div className="video-admin-badges">
          <span className="badge badge-info">{parsed?.platformLabel || 'Video'}</span>
          <span className="badge badge-muted">{item.category}</span>
          {item.featured && <span className="badge badge-warn">Nổi bật Trang chủ</span>}
          {item.highlight && <span className="badge badge-brand">Video lớn</span>}
          {!item.published && <span className="badge badge-danger">Đang ẩn</span>}
        </div>
        <h3 className="video-admin-title">{item.title}</h3>
        {item.description && <p className="video-admin-desc">{item.description}</p>}
        <div className="cell-muted" style={{ fontSize: '0.78rem' }}>
          Ngày: {item.date || '—'}
        </div>

        <div className="video-admin-actions">
          <div className="video-admin-toggles">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={saving}
              onClick={() => onToggle('featured')}
              title={item.featured ? 'Bỏ ghim Trang chủ' : 'Ghim lên Trang chủ'}
            >
              <FiStar style={{ color: item.featured ? 'var(--brand)' : undefined }} />
              {item.featured ? 'Nổi bật' : 'Ghim'}
            </button>
            {item.featured && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={saving}
                onClick={onHighlight}
                title="Video hiện to nhất ở khối nổi bật (chỉ 1)"
              >
                {item.highlight ? 'Bỏ video lớn' : 'Đặt làm video lớn'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={saving}
              onClick={() => onToggle('published')}
              title={item.published ? 'Tạm ẩn khỏi website' : 'Công khai'}
            >
              {item.published ? <FiEye /> : <FiEyeOff />}
              {item.published ? 'Hiện' : 'Ẩn'}
            </button>
          </div>
          <div className="video-admin-tools">
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Chia sẻ" onClick={onShare} title="Chia sẻ lên Facebook, Zalo, Telegram…">
              <FiShare2 />
            </button>
            <a
              href={videoPageUrl(item.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-icon"
              aria-label="Mở trang chi tiết video"
              title="Mở trang chi tiết video"
            >
              <FiExternalLink />
            </a>
            <button type="button" className="btn btn-ghost btn-icon" onClick={onEdit} aria-label="Chỉnh sửa" title="Chỉnh sửa">
              <FiEdit2 />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon video-admin-del"
              disabled={saving}
              onClick={onDelete}
              aria-label="Xóa video"
              title="Xóa video"
            >
              <FiTrash2 />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default VideoCard;
