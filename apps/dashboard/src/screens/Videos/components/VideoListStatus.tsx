import { FiExternalLink, FiFilm, FiPlus } from 'react-icons/fi';
import { videoPageUrl, type VideoItem } from '../videoModel';

/** Báo vừa lưu video, kèm link xem trên web nếu đang công khai. */
export const VideoSavedBanner = ({ video }: { video: VideoItem | null }) =>
  video ? (
    <div className="wp-saved-banner">
      <span>
        Đã lưu video <strong>{video.title}</strong>
        {video.published ? '.' : ' (đang ẩn, chưa hiện trên website).'}
      </span>
      {video.published && (
        <a href={videoPageUrl(video.id)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          <FiExternalLink /> Xem trên web
        </a>
      )}
    </div>
  ) : null;

type VideoListStatusProps = {
  error: string | null;
  /** Chưa có video nào (khác với lọc không ra kết quả). */
  noVideos: boolean;
  onRetry: () => void;
  onCreate: () => void;
};

/** Lỗi tải danh sách, hoặc danh sách trống. */
const VideoListStatus = ({ error, noVideos, onRetry, onCreate }: VideoListStatusProps) =>
  error ? (
    <div className="empty">
      <strong>Không tải được danh sách video</strong>
      <span>{error}</span>
      <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  ) : (
    <div className="empty">
      <FiFilm size={28} style={{ opacity: 0.45 }} />
      <strong>{noVideos ? 'Chưa có video nào được đăng' : 'Không tìm thấy video phù hợp'}</strong>
      <span>
        {noVideos
          ? 'Bấm "Đăng Video mới" và dán link YouTube hoặc Facebook để video tự động nhảy vào khung phát.'
          : 'Thử đổi từ khóa hoặc chọn lại chuyên mục khác.'}
      </span>
      {noVideos && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
          <FiPlus /> Đăng Video đầu tiên
        </button>
      )}
    </div>
  );

export default VideoListStatus;
