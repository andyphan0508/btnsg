import { useEffect, useMemo, useState } from 'react';
import { FiCheck, FiCornerUpLeft, FiEdit2, FiExternalLink, FiFileText, FiSearch, FiShare2, FiTrash2 } from 'react-icons/fi';
import { POST_CATEGORY_LABEL, postPath, type NewsPostMeta, type PostCategory } from '../../../api/newsApi';
import { PUBLIC_LANDING_URL } from '../../../ui/FacebookShareModal';
import EmptyState from '../../../ui/EmptyState';
import LoadingState from '../../../ui/LoadingState';

type NewsPostListProps = {
  posts: NewsPostMeta[];
  initialCategory: 'all' | PostCategory;
  isLoading: boolean;
  error: string | null;
  editingPostId: string | null;
  deletingPostId: string | null;
  onEdit: (post: NewsPostMeta) => void;
  onDelete: (post: NewsPostMeta) => void;
  onShare: (post: NewsPostMeta) => void;
  /** Người viết không sửa/xoá được bài đã lên web. */
  canEdit: (post: NewsPostMeta) => boolean;
  showCategory: boolean;
  /** Linh vụ/Admin: duyệt & đăng / trả lại bài chờ duyệt. */
  onReview?: (post: NewsPostMeta, approve: boolean) => void;
};

const statusOf = (post: NewsPostMeta) =>
  post.published
    ? { label: 'Công khai', cls: 'badge-green' }
    : post.pending
    ? { label: 'Chờ duyệt', cls: 'badge-amber' }
    : post.reviewNote
    ? { label: 'Bị trả lại', cls: 'badge-red' }
    : { label: 'Bản nháp', cls: 'badge-grey' };

const formatDate = (isoDate: string): string => {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate || 'Chưa đặt ngày';
  return `${day}/${month}/${year}`;
};

const NewsPostList = ({
  posts,
  initialCategory,
  isLoading,
  error,
  editingPostId,
  deletingPostId,
  onEdit,
  onDelete,
  onShare,
  canEdit,
  showCategory,
  onReview,
}: NewsPostListProps) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'pending'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PostCategory>(initialCategory);
  // Đổi giữa /dang-bai và /tinh-nguyen-bai: cùng component nên đồng bộ lại bộ lọc.
  useEffect(() => setCategoryFilter(initialCategory), [initialCategory]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter === 'published' && !post.published) return false;
      if (statusFilter === 'draft' && post.published) return false;
      if (statusFilter === 'pending' && !post.pending) return false;
      if (categoryFilter !== 'all' && post.category !== categoryFilter) return false;
      if (q) {
        const hay = `${post.title} ${post.description} ${post.date} ${post.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, searchQuery, statusFilter, categoryFilter]);

  const publishedCount = useMemo(() => posts.filter((p) => p.published).length, [posts]);
  const draftCount = posts.length - publishedCount;
  const pendingCount = useMemo(() => posts.filter((p) => p.pending).length, [posts]);
  // Có bài chờ duyệt thì người duyệt thấy ngay danh sách cần xử lý.
  useEffect(() => {
    if (onReview && pendingCount > 0) setStatusFilter('pending');
  }, [Boolean(onReview), pendingCount > 0]);

  return (
    <div className="card">
      <div className="wp-list-head">
        <div>
          <div className="card-title" style={{ margin: 0 }}>
            Tất cả bài viết ({posts.length})
          </div>
          <span className="cell-muted" style={{ fontSize: '0.8rem' }}>
            {publishedCount} công khai · {draftCount} chưa đăng{pendingCount > 0 ? ` (${pendingCount} chờ duyệt)` : ''}
          </span>
        </div>

        <div className="segmented" role="group" aria-label="Lọc trạng thái bài viết">
          <button
            type="button"
            className={statusFilter === 'all' ? 'active' : undefined}
            onClick={() => setStatusFilter('all')}
          >
            Tất cả ({posts.length})
          </button>
          <button
            type="button"
            className={statusFilter === 'published' ? 'active' : undefined}
            onClick={() => setStatusFilter('published')}
          >
            Công khai ({publishedCount})
          </button>
          <button
            type="button"
            className={statusFilter === 'draft' ? 'active' : undefined}
            onClick={() => setStatusFilter('draft')}
          >
            Bản nháp ({draftCount})
          </button>
          {(onReview || pendingCount > 0) && (
            <button
              type="button"
              className={statusFilter === 'pending' ? 'active' : undefined}
              onClick={() => setStatusFilter('pending')}
            >
              Chờ duyệt ({pendingCount})
            </button>
          )}
        </div>
      </div>

      {showCategory && (
      <div className="segmented" role="group" aria-label="Lọc chuyên mục" style={{ marginBottom: 12 }}>
        {(['all', 'tin-tuc', 'tinh-nguyen'] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={categoryFilter === value ? 'active' : undefined}
            onClick={() => setCategoryFilter(value)}
          >
            {value === 'all' ? 'Tất cả' : POST_CATEGORY_LABEL[value]}
          </button>
        ))}
      </div>
      )}

      <div className="toolbar" style={{ marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <FiSearch
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            value={searchQuery}
            placeholder="Tìm bài viết theo tiêu đề, mô tả…"
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {isLoading && <LoadingState label="Đang tải danh sách bài viết…" />}
      {error && <div className="form-error">{error}</div>}
      {!isLoading && !error && filteredPosts.length === 0 && (
        <EmptyState
          icon={<FiFileText />}
          title={posts.length === 0 ? 'Chưa có bài viết nào' : 'Không tìm thấy bài viết phù hợp'}
          hint={posts.length === 0 ? 'Bấm "+ Viết bài mới" ở góc trên để soạn bài đầu tiên.' : 'Thử từ khóa khác hoặc đổi bộ lọc.'}
        />
      )}

      {!isLoading && !error && filteredPosts.length > 0 && (
        <div className="wp-post-list">
          {filteredPosts.map((post) => {
            const publicUrl = `${PUBLIC_LANDING_URL}${postPath(post)}`;
            const status = statusOf(post);
            const editable = canEdit(post);
            return (
              <div
                key={post.id}
                className={`wp-post-row${post.id === editingPostId ? ' is-active' : ''}`}
              >
                <div className="wp-post-thumb">
                  {post.cover ? (
                    <img src={post.cover} alt={post.title} loading="lazy" />
                  ) : (
                    <FiFileText />
                  )}
                </div>

                <div className="wp-post-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="wp-post-title-btn"
                      disabled={!editable}
                      onClick={() => onEdit(post)}
                    >
                      {post.title}
                    </button>
                    <span className={`badge ${status.cls}`}>{status.label}</span>
                    {showCategory && <span className="badge badge-grey">{POST_CATEGORY_LABEL[post.category]}</span>}
                    {post.tags.map((tag) => (
                      <span key={tag} className="cell-muted" style={{ fontSize: '0.78rem' }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <div className="cell-muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    {formatDate(post.date)}
                    {post.authorName && onReview ? ` · ${post.authorName}` : ''}
                    {post.description ? ` — ${post.description}` : ''}
                  </div>
                  {!post.published && !post.pending && post.reviewNote && (
                    <div style={{ fontSize: '0.82rem', marginTop: 2, color: 'var(--red)' }}>Cần sửa: {post.reviewNote}</div>
                  )}
                </div>

                <div className="wp-post-actions">
                  {onReview && post.pending && (
                    <>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => onReview(post, true)}>
                        <FiCheck /> Duyệt & đăng
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => onReview(post, false)}>
                        <FiCornerUpLeft /> Trả lại
                      </button>
                    </>
                  )}
                  {editable && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => onEdit(post)}>
                      <FiEdit2 /> {onReview && post.pending ? 'Xem' : 'Sửa'}
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onShare(post)}>
                    <FiShare2 /> Facebook
                  </button>
                  {post.published && (
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                      title="Mở bài viết trên web"
                    >
                      <FiExternalLink />
                    </a>
                  )}
                  {editable && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label="Xóa bài viết"
                      disabled={deletingPostId === post.id}
                      onClick={() => onDelete(post)}
                    >
                      <FiTrash2 />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NewsPostList;
