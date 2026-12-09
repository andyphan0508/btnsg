import { useEffect, useMemo, useState } from 'react';
import { FiPlus } from 'react-icons/fi';
import { mergeSiteContent, parseVideoEmbed } from '@btnsg/shared';
import { siteContentApi } from '../../api/siteContentApi';
import { useAuth } from '../../auth/AuthContext';
import { useDialog } from '../../components/DialogProvider';
import FacebookShareModal, { PUBLIC_LANDING_URL } from '../../components/FacebookShareModal';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import PageHeader from '../../components/PageHeader';
import ViewOnWeb from '../../components/ViewOnWeb';
import { usePagination } from '../../utils/usePagination';
import { useDirtyGuard } from '../../utils/useDirtyGuard';
import { useComposeIntent } from '../../utils/useComposeIntent';
import { todayIsoDate } from '../../utils/format';
import { emptyVideo, normalizeVideoRow, type VideoItem } from './videoModel';
import VideoCard from './components/VideoCard';
import VideoEditModal from './components/VideoEditModal';
import VideoToolbar from './components/VideoToolbar';
import VideoListStatus, { VideoSavedBanner } from './components/VideoListStatus';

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
  const [draft, setDraft] = useState<VideoItem>(emptyVideo());
  const [shareVideo, setShareVideo] = useState<VideoItem | null>(null);
  /** Video vừa đăng / cập nhật — hiện thông báo kèm link xem trên web. */
  const [postedVideo, setPostedVideo] = useState<VideoItem | null>(null);
  const { markClean, confirmLeave } = useDirtyGuard(isModalOpen ? JSON.stringify(draft) : '');
  const closeModal = async () => {
    if (!(await confirmLeave())) return;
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
    setDraft(emptyVideo());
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

  const showList = !isLoading && !loadError && filtered.length > 0;

  return (
    <div className="screen">
      <PageHeader
        title="Video"
        subtitle="Dán link YouTube, Facebook, Vimeo, TikTok hoặc Google Drive. Video sẽ phát ngay trên website, không cần tải lên."
        actions={
          <div className="head-actions">
            <ViewOnWeb path="/video" />
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <FiPlus /> Đăng Video mới
            </button>
          </div>
        }
      />

      <p className="page-sub" style={{ marginBottom: 12 }}>
        Tick Nổi bật để đưa video lên khối nổi bật ở Trang chủ (tối đa 1 video lớn + 4 video nhỏ). Chọn Video lớn cho video
        muốn hiện to nhất.
      </p>

      <VideoSavedBanner video={postedVideo} />
      <VideoToolbar search={search} onSearch={setSearch} category={categoryFilter} onCategory={setCategoryFilter} total={videos.length} />

      {isLoading && <LoadingState label="Đang tải danh sách video…" />}
      {!isLoading && !showList && (
        <VideoListStatus error={loadError} noVideos={videos.length === 0} onRetry={fetchVideos} onCreate={openCreateModal} />
      )}

      {showList && (
        <>
          <div className="video-card-grid">
            {pager.pageItems.map(({ item, index }) => (
              <VideoCard
                key={item.id}
                item={item}
                playing={Boolean(playingIds[item.id])}
                saving={isSaving}
                onPlay={() => setPlayingIds((prev) => ({ ...prev, [item.id]: true }))}
                onToggle={(field) => toggleFlag(index, field)}
                onHighlight={() => setHighlight(index)}
                onShare={() => setShareVideo(item)}
                onEdit={() => openEditModal(index)}
                onDelete={() => handleDelete(index)}
              />
            ))}
          </div>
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
        </>
      )}

      <VideoEditModal
        isOpen={isModalOpen}
        isNew={editingIndex === null}
        draft={draft}
        parsed={parsedDraft}
        saving={isSaving}
        onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        onSave={handleSaveModal}
        onClose={closeModal}
      />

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
