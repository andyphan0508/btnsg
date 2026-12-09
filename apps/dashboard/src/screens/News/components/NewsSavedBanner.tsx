import { FiExternalLink, FiShare2 } from 'react-icons/fi';
import { LANDING_URL } from '../../../api/siteContentApi';
import { postPath, type NewsPostMeta } from '../../../api/newsApi';

type NewsSavedBannerProps = {
  post: NewsPostMeta | null;
  onShare: (post: NewsPostMeta) => void;
  onNew: () => void;
};

/** Báo vừa lưu / gửi duyệt, kèm nút chia sẻ, xem trên web, viết bài khác. */
const NewsSavedBanner = ({ post, onShare, onNew }: NewsSavedBannerProps) => {
  if (!post) return null;
  return (
    <div className="wp-saved-banner">
      <span>
        {post.pending ? 'Đã gửi' : 'Đã lưu'} <strong>{post.title}</strong> (
        {post.pending ? 'chờ Trưởng ban duyệt' : post.published ? 'Công khai' : 'Bản nháp'}).
      </span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {!post.pending && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onShare(post)}>
            <FiShare2 /> Chia sẻ lên Facebook ngay
          </button>
        )}
        {post.published && !post.pending && LANDING_URL && (
          <a href={`${LANDING_URL}${postPath(post)}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
            <FiExternalLink /> Xem trên web
          </a>
        )}
        <button type="button" className="btn btn-outline btn-sm" onClick={onNew}>
          + Viết bài khác
        </button>
      </div>
    </div>
  );
};

export default NewsSavedBanner;
