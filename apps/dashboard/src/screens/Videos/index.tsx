import { useEffect, useMemo, useState } from 'react';
import {
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiEyeOff,
  FiFilm,
  FiPlay,
  FiPlus,
  FiSearch,
  FiShare2,
  FiStar,
  FiTrash2,
} from 'react-icons/fi';
import { mergeSiteContent, parseVideoEmbed, type SiteRecord } from '@btnsg/shared';
import { LANDING_URL, siteContentApi } from '../../api/siteContentApi';
import { useAuth } from '../../auth/AuthContext';
import { useDialog } from '../../components/DialogProvider';
import FacebookShareModal, { PUBLIC_LANDING_URL } from '../../components/FacebookShareModal';
import LoadingState from '../../components/LoadingState';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { usePagination } from '../../utils/usePagination';
import ViewOnWeb from '../../components/ViewOnWeb';
import { useDirtyGuard } from '../../utils/useDirtyGuard';
import { useComposeIntent } from '../../utils/useComposeIntent';
import { todayIsoDate } from '../../utils/format';

const VIDEO_CATEGORIES = [
  'Sinh hoạt & Thông công',
  'Thờ phượng & Ngợi khen',
  'Lời chứng & Chia sẻ',
  'Bài giảng & Bồi linh',
  'Sự kiện & Dã ngoại',
] as const;

type VideoItem = {
  id: string;
  title: string;
  url: string;
  category: string;
  date: string;
  description: string;
  featured: boolean;
  highlight: boolean;
  published: boolean;
};


// Giữ mọi ô khác của mục (vd title_en/description_en nhập ở chế độ English) — không xoá khi lưu lại.
const normalizeVideoRow = (raw: SiteRecord, idx: number): VideoItem => ({
  ...raw,
  id: String(raw.id || `vid-${Date.now()}-${idx}`),
  title: String(raw.title || ''),
  url: String(raw.url || ''),
  category: String(raw.category || VIDEO_CATEGORIES[0]),
  date: String(raw.date || todayIsoDate()),
  description: String(raw.description || ''),
  featured: Boolean(raw.featured),
  highlight: Boolean(raw.highlight) && Boolean(raw.featured),
  published: raw.published === undefined ? true : Boolean(raw.published),
});

const emptyDraft = (): VideoItem => ({
  id: `vid-${Date.now().toString(36)}`,
  title: '',
  url: '',
  category: VIDEO_CATEGORIES[0],
  date: todayIsoDate(),
  description: '',
  featured: false,
  highlight: false,
  published: true,
});

const VideosScreen = () => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [draft, setDraft] = useState<VideoItem>(emptyDraft());
  const [shareVideo, setShareVideo] = useState<VideoItem | null>(null);
  /** Video vừa đăng / cập nhật — hiện thông báo kèm link xem trên web. */
  const [postedVideo, setPostedVideo] = useState<VideoItem | null>(null);
  const { markClean, confirmLeave } = useDirtyGuard(isModalOpen ? JSON.stringify(draft) : '');
  const closeModal = () => {
    if (!confirmLeave()) return;
    markClean();
    setIsModalOpen(false);
  };

  const fetchVideos = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const merged = mergeSiteContent(await siteContentApi.getAll());
      const rows = Array.isArray(merged.videos) ? merged.videos : [];
      setVideos(rows.map(normalizeVideoRow));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const persistVideos = async (next: VideoItem[], successMsg: string) => {
    try {
      setIsSaving(true);
      await siteContentApi.save({ videos: next }, profile?.fullName || 'Ban Điều Hành');
      setVideos(next);
      notify(successMsg);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không lưu được danh sách video.', 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const parsedDraft = useMemo(() => parseVideoEmbed(draft.url), [draft.url]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      });
  }, [videos, search, categoryFilter]);

  const pager = usePagination(filtered, 12, `${search}|${categoryFilter}`);

  const openCreateModal = () => {
    setEditingIndex(null);
    setDraft(emptyDraft());
    markClean();
    setIsModalOpen(true);
  };
  useComposeIntent(openCreateModal);

  const openEditModal = (index: number) => {
    setEditingIndex(index);
    setDraft({ ...videos[index] });
    markClean();
    setIsModalOpen(true);
  };

  const handleSaveModal = async () => {
    if (!draft.title.trim()) {
      notify('Vui lòng nhập tiêu đề video.', 'error');
      return;
    }
    if (!parsedDraft) {
      notify('Link video chưa hợp lệ. Hãy dán link YouTube, Facebook, Vimeo, TikTok hoặc Drive.', 'error');
      return;
    }
    const cleanItem: VideoItem = {
      ...draft,
      id: draft.id || `vid-${Date.now().toString(36)}`,
      title: draft.title.trim(),
      url: parsedDraft.canonicalUrl,
      description: draft.description.trim(),
      date: draft.date.trim() || todayIsoDate(),
    };
    cleanItem.highlight = cleanItem.highlight && cleanItem.featured;
    const base = cleanItem.highlight ? videos.map((v) => ({ ...v, highlight: false })) : videos;
    const next =
      editingIndex === null
        ? [cleanItem, ...base]
        : base.map((v, i) => (i === editingIndex ? cleanItem : v));
    const ok = await persistVideos(
      next,
      editingIndex === null ? 'Đã đăng video mới lên Website!' : 'Đã cập nhật thông tin video.',
    );
    if (ok) {
      markClean();
      setIsModalOpen(false);
      setPostedVideo(cleanItem);
    }
  };

  const handleDelete = async (index: number) => {
    const target = videos[index];
    const ok = await confirm({
      title: 'Xóa video khỏi thư viện',
      message: `Xóa video "${target.title || 'chưa đặt tên'}"? Hành động này sẽ gỡ video khỏi website.`,
      confirmLabel: 'Xóa video',
      danger: true,
    });
    if (!ok) return;
    const next = videos.filter((_, i) => i !== index);
    await persistVideos(next, 'Đã xóa video.');
  };

  const toggleFlag = async (index: number, field: 'published' | 'featured') => {
    const next = videos.map((v, i) =>
      i === index ? { ...v, [field]: !v[field], ...(field === 'featured' && v.featured ? { highlight: false } : {}) } : v,
    );
    await persistVideos(
      next,
      field === 'published'
        ? next[index].published
          ? 'Đã công khai video.'
          : 'Đã tạm ẩn video.'
        : next[index].featured
          ? 'Đã ghim video nổi bật lên Trang chủ.'
          : 'Đã bỏ ghim nổi bật.',
    );
  };

  // Chọn đúng 1 video lớn; tự bật nổi bật. Bấm lại để bỏ.
  const setHighlight = async (index: number) => {
    const on = !videos[index].highlight;
    const next = videos.map((v, i) =>
      i === index ? { ...v, highlight: on, featured: on || v.featured } : { ...v, highlight: false },
    );
    await persistVideos(next, on ? 'Đã đặt làm video lớn ở Trang chủ.' : 'Đã bỏ video lớn.');
  };

  return (
    <div className="screen">
      <div className="page-head">
        <div>
          <h2 className="page-title">Video</h2>
          <p className="page-sub">
            Dán link YouTube, Facebook, Vimeo, TikTok hoặc Google Drive. Video sẽ phát ngay trên website, không cần tải lên.
          </p>
        </div>
        <div className="head-actions">
          <ViewOnWeb path="/video" />
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <FiPlus /> Đăng Video mới
          </button>
        </div>
      </div>

      <p className="page-sub" style={{ marginBottom: 12 }}>
        Tick Nổi bật để đưa video lên khối nổi bật ở Trang chủ (tối đa 1 video lớn + 4 video nhỏ). Chọn Video lớn cho video
        muốn hiện to nhất.
      </p>

      {postedVideo && (
        <div className="wp-saved-banner">
          <span>
            Đã lưu video <strong>{postedVideo.title}</strong>
            {postedVideo.published ? '.' : ' (đang ẩn, chưa hiện trên website).'}
          </span>
          {postedVideo.published && (
            <a
              href={`${(LANDING_URL || PUBLIC_LANDING_URL).replace(/\/$/, '')}/video/${postedVideo.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm"
            >
              <FiExternalLink /> Xem trên web
            </a>
          )}
        </div>
      )}

      <div className="toolbar">
        <div className="search-wrap" style={{ flex: 1, minWidth: 220 }}>
          <FiSearch className="search-icon" />
          <input
            className="input search-input"
            placeholder="Tìm theo tiêu đề, mô tả, chuyên mục…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          style={{ width: 'auto', minWidth: 210 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">Tất cả chuyên mục ({videos.length})</option>
          {VIDEO_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <LoadingState label="Đang tải danh sách video…" />}

      {!isLoading && loadError && (
        <div className="empty">
          <strong>Không tải được danh sách video</strong>
          <span>{loadError}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchVideos}>
            Thử lại
          </button>
        </div>
      )}

      {!isLoading && !loadError && filtered.length === 0 && (
        <div className="empty">
          <FiFilm size={28} style={{ opacity: 0.45 }} />
          <strong>{videos.length === 0 ? 'Chưa có video nào được đăng' : 'Không tìm thấy video phù hợp'}</strong>
          <span>
            {videos.length === 0
              ? 'Bấm "Đăng Video mới" và dán link YouTube hoặc Facebook để video tự động nhảy vào khung phát.'
              : 'Thử đổi từ khóa hoặc chọn lại chuyên mục khác.'}
          </span>
          {videos.length === 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <FiPlus /> Đăng Video đầu tiên
            </button>
          )}
        </div>
      )}

      {!isLoading && !loadError && filtered.length > 0 && (
        <div className="video-card-grid">
          {pager.pageItems.map(({ item, index }) => {
            const parsed = parseVideoEmbed(item.url);
            const isPlaying = Boolean(playingIds[item.id]);
            return (
              <article key={item.id} className={`card video-admin-card${item.published ? '' : ' is-hidden-item'}`}>
                <div className={`video-embed-box${parsed?.aspect === '9/16' ? ' is-vertical' : ''}`}>
                  {parsed && (isPlaying || !parsed.thumbnailUrl) ? (
                    <iframe
                      src={parsed.embedUrl}
                      title={item.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                    />
                  ) : parsed?.thumbnailUrl ? (
                    <button
                      type="button"
                      className="video-thumb-btn"
                      onClick={() => setPlayingIds((prev) => ({ ...prev, [item.id]: true }))}
                      aria-label={`Phát thử ${item.title}`}
                    >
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
                      disabled={isSaving}
                      onClick={() => toggleFlag(index, 'featured')}
                      title={item.featured ? 'Bỏ ghim Trang chủ' : 'Ghim lên Trang chủ'}
                    >
                      <FiStar style={{ color: item.featured ? 'var(--brand)' : undefined }} />
                      {item.featured ? 'Nổi bật' : 'Ghim'}
                    </button>
                    {item.featured && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={isSaving}
                        onClick={() => setHighlight(index)}
                        title="Video hiện to nhất ở khối nổi bật (chỉ 1)"
                      >
                        {item.highlight ? 'Bỏ video lớn' : 'Đặt làm video lớn'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isSaving}
                      onClick={() => toggleFlag(index, 'published')}
                      title={item.published ? 'Tạm ẩn khỏi website' : 'Công khai'}
                    >
                      {item.published ? <FiEye /> : <FiEyeOff />}
                      {item.published ? 'Hiện' : 'Ẩn'}
                    </button>
                    </div>
                    <div className="video-admin-tools">
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Chia sẻ"
                      onClick={() => setShareVideo(item)}
                      title="Chia sẻ lên Facebook, Zalo, Telegram…"
                    >
                      <FiShare2 />
                    </button>
                    <a
                      href={`${(LANDING_URL || PUBLIC_LANDING_URL).replace(/\/$/, '')}/video/${item.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-icon"
                      aria-label="Mở trang chi tiết video"
                      title="Mở trang chi tiết video"
                    >
                      <FiExternalLink />
                    </a>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => openEditModal(index)}
                      aria-label="Chỉnh sửa"
                      title="Chỉnh sửa"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon video-admin-del"
                      disabled={isSaving}
                      onClick={() => handleDelete(index)}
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
          })}
        </div>
      )}

      {!isLoading && !loadError && filtered.length > 0 && (
        <Pagination
          page={pager.page}
          totalPages={pager.totalPages}
          pageSize={pager.pageSize}
          total={pager.total}
          unit="video"
          sizes={[6, 12, 24]}
          onPageChange={pager.setPage}
          onPageSizeChange={pager.setPageSize}
        />
      )}

      <Modal
        size="lg"
        isOpen={isModalOpen}
        title={editingIndex === null ? 'Đăng Video mới (Link → iframe)' : 'Chỉnh sửa Video'}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={closeModal}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isSaving || !parsedDraft || !draft.title.trim()}
              onClick={handleSaveModal}
            >
              {isSaving ? 'Đang lưu…' : editingIndex === null ? 'Đăng lên Website' : 'Lưu thay đổi'}
            </button>
          </>
        }
      >
        <div className="video-modal-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">
                Đường dẫn Video * <span className="cell-muted">(tự nhận diện iframe)</span>
              </label>
              <input
                className="input"
                value={draft.url}
                placeholder="https://www.youtube.com/watch?v=... hoặc https://www.facebook.com/.../videos/..."
                onChange={(e) => setDraft((prev) => ({ ...prev, url: e.target.value }))}
              />
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">Tiêu đề Video *</label>
              <input
                className="input"
                value={draft.title}
                placeholder="VD: Đêm Thờ Phượng Tháng 11 — Nguồn Sáng Giữa Đời"
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              />
            </div>

            <div className="video-modal-meta-row">
              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Chuyên mục</label>
                <select
                  className="select"
                  value={draft.category}
                  onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
                >
                  {VIDEO_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Ngày phát / ghi hình</label>
                <input
                  type="date"
                  className="input"
                  value={draft.date}
                  onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                />
              </div>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">Mô tả ngắn</label>
              <textarea
                className="textarea"
                rows={3}
                value={draft.description}
                placeholder="Chia sẻ ngắn về bối cảnh chương trình, diễn giả hoặc lời chứng…"
                onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', paddingTop: 4 }}>
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={draft.published}
                  onChange={(e) => setDraft((prev) => ({ ...prev, published: e.target.checked }))}
                />
                <span>Công khai trên Website</span>
              </label>
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(e) => setDraft((prev) => ({ ...prev, featured: e.target.checked }))}
                />
                <span>Ghim nổi bật trên Trang chủ</span>
              </label>
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={draft.highlight}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, highlight: e.target.checked, featured: e.target.checked || prev.featured }))
                  }
                />
                <span>Video lớn (hiện to nhất, chỉ 1)</span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="field-label">
              Xem trước khung nhúng iframe {parsedDraft ? `(${parsedDraft.platformLabel})` : ''}
            </div>
            {parsedDraft ? (
              <div className={`video-embed-box${parsedDraft.aspect === '9/16' ? ' is-vertical' : ''}`}>
                <iframe
                  src={parsedDraft.embedUrl}
                  title={draft.title || 'Xem trước video'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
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

      <FacebookShareModal
        isOpen={Boolean(shareVideo)}
        onClose={() => setShareVideo(null)}
        url={shareVideo ? `${PUBLIC_LANDING_URL}/video/${shareVideo.id}` : PUBLIC_LANDING_URL}
        title={shareVideo?.title || ''}
        description={shareVideo?.description || ''}
        coverUrl={shareVideo ? parseVideoEmbed(shareVideo.url)?.thumbnailUrl || '' : ''}
        isDraft={Boolean(shareVideo && !shareVideo.published)}
      />
    </div>
  );
};

export default VideosScreen;
