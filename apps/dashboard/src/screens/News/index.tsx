import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { isHtmlContent, markdownToBasicHtml, normalizeTag, sameTag, stripHtmlToText } from '@btnsg/shared';
import { useComposeIntent } from '../../utils/useComposeIntent';
import { useAuth } from '../../auth/AuthContext';
import { reviewMode } from '../../api/changeRequests';
import { momentsApi, parseTags, type Moment } from '../../api/momentsApi';
import { noteApi } from '../../api/resourceApi';
import { newsApi, postPath, type NewsImage, type NewsPostMeta, type PostCategory } from '../../api/newsApi';
import { useDialog } from '../../components/DialogProvider';
import FacebookShareModal, { PUBLIC_LANDING_URL } from '../../components/FacebookShareModal';
import Modal from '../../components/Modal';
import RichTextEditor, { type RichEditorApi } from '../../components/RichTextEditor';
import StorageBanner, { useStorageBlocked } from '../../components/StorageBanner';
import Card from '../../components/Card';
import MomentsPickerModal from '../../components/MomentsPickerModal';
import PageHeader from '../../components/PageHeader';
import { useDirtyGuard } from '../../utils/useDirtyGuard';
import { compressImage, type CompressedImage } from '../../utils/imageCompress';
import { todayIsoDate } from '../../utils/format';
import NewsImagePicker from './components/NewsImagePicker';
import NewsMarkdownPreview from './components/NewsMarkdownPreview';
import NewsPostList from './components/NewsPostList';
import NewsHeaderActions from './components/NewsHeaderActions';
import NewsSavedBanner from './components/NewsSavedBanner';
import NewsPublishCard, { type PostFields } from './components/NewsPublishCard';
import NewsCoverCard from './components/NewsCoverCard';
import NewsEditorBar from './components/NewsEditorBar';

const normalizeName = (name: string): string => name.normalize('NFC').toLowerCase();
const stripExtension = (name: string): string => name.replace(/\.[a-z0-9]+$/i, '');
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const emptyFields = (category: PostCategory): PostFields => ({
  title: '',
  date: todayIsoDate(),
  published: true,
  description: '',
  category,
  scripture: '',
  tagsText: '',
});

type ViewMode = 'list' | 'editor';
/** Ảnh chọn từ mục Ảnh dùng làm bìa hay chèn vào nội dung. */
type PickerMode = 'content' | 'cover';

const NewsScreen = () => {
  const { confirm, notify } = useDialog();
  const { profile } = useAuth();
  // BĐH / Linh vụ / Truyền thông: lưu = gửi Trưởng ban duyệt (hàng chờ duyệt).
  const staged = reviewMode();
  // /tinh-nguyen-bai: cùng màn hình, danh sách lọc sẵn Tĩnh nguyện và bài mới mặc định Tĩnh nguyện.
  const defaultCategory: PostCategory = useLocation().pathname.startsWith('/tinh-nguyen') ? 'tinh-nguyen' : 'tin-tuc';
  const editorApiRef = useRef<RichEditorApi | null>(null);

  // 1. State — danh sách bài & chế độ màn hình
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [posts, setPosts] = useState<NewsPostMeta[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState<boolean>(true);
  const [postsError, setPostsError] = useState<string | null>(null);

  // State — form soạn bài
  const [draftPostId, setDraftPostId] = useState<string>(() => crypto.randomUUID());
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [fields, setFields] = useState<PostFields>(() => emptyFields(defaultCategory));
  const [pending, setPending] = useState<boolean>(false);
  const [reviewNote, setReviewNote] = useState<string>('');
  const [tagPool, setTagPool] = useState<string[]>([]);
  const [contentHtml, setContentHtml] = useState<string>('');
  const [images, setImages] = useState<CompressedImage[]>([]);
  const [existingImages, setExistingImages] = useState<NewsImage[]>([]);
  const [coverName, setCoverName] = useState<string>('');
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const storageBlocked = useStorageBlocked(posts.length);
  const patchFields = (patch: Partial<PostFields>) => setFields((f) => ({ ...f, ...patch }));

  // State — lưu / preview / chia sẻ / chọn ảnh từ mục Ảnh
  const [isLoadingEditingPost, setIsLoadingEditingPost] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishProgress, setPublishProgress] = useState<string>('');
  const [publishError, setPublishError] = useState<string | null>(null);
  const [lastSavedPost, setLastSavedPost] = useState<NewsPostMeta | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);
  const [shareTarget, setShareTarget] = useState<NewsPostMeta | null>(null);
  const [momentsPickerMode, setMomentsPickerMode] = useState<PickerMode | null>(null);

  const { dirty, markClean, confirmLeave } = useDirtyGuard(
    JSON.stringify([fields, contentHtml, coverName, images.length, existingImages.length]),
  );

  // 2. Logic thuần
  const resolveImageUrl = (src: string): string => {
    if (/^(https?:\/\/|blob:|data:)/i.test(src)) return src;
    const key = normalizeName(src.trim());
    const keyNoExt = stripExtension(key);
    const matches = (name: string) => normalizeName(name) === key || stripExtension(normalizeName(name)) === keyNoExt;
    const picked = images.find((img) => matches(img.name));
    if (picked) return picked.previewUrl;
    return existingImages.find((img) => matches(img.name))?.id ?? '';
  };

  const coverUrl = coverName ? resolveImageUrl(coverName) : '';

  const editorImages = useMemo(
    () => [
      ...existingImages.map((img) => ({ name: img.name, url: img.id })),
      ...images.map((img) => ({ name: img.name, url: img.previewUrl })),
    ],
    [existingImages, images],
  );

  const tagSuggestions = useMemo(() => {
    const out: string[] = [];
    for (const tag of [...posts.flatMap((p) => p.tags), ...tagPool].map(normalizeTag)) {
      if (tag && !out.some((t) => sameTag(t, tag))) out.push(tag);
    }
    return out.sort((a, b) => a.localeCompare(b, 'vi'));
  }, [posts, tagPool]);

  /** Bìa đã lưu (id ảnh) → tên ảnh trong bài; không thấy thì giữ nguyên URL. */
  const coverNameOf = (list: NewsImage[], cover: string | undefined) => list.find((img) => img.id === cover)?.name ?? cover ?? '';

  const metaOf = (id: string, cover: string): NewsPostMeta => ({
    id,
    title: fields.title.trim() || 'Bài viết mới',
    date: fields.date,
    description: fields.description.trim(),
    cover,
    published: fields.published,
    category: fields.category,
    tags: parseTags(fields.tagsText),
    scripture: fields.scripture,
    pending,
    reviewNote,
    authorName: '',
    authorId: '',
  });

  const resetForm = (): void => {
    setDraftPostId(crypto.randomUUID());
    setEditingPostId(null);
    setFields(emptyFields(defaultCategory));
    setPending(false);
    setReviewNote('');
    setContentHtml('');
    setImages([]);
    setExistingImages([]);
    setCoverName('');
    setPublishError(null);
    setLastSavedPost(null);
    markClean();
  };

  const openNewEditor = () => {
    resetForm();
    setViewMode('editor');
  };
  useComposeIntent(openNewEditor);

  const leaveToList = async () => {
    if (!(await confirmLeave())) return;
    markClean();
    setViewMode('list');
  };

  const validatePost = (): string | null => {
    if (!fields.title.trim()) return 'Vui lòng nhập tiêu đề bài viết.';
    if (!stripHtmlToText(contentHtml) && !/<img\b/i.test(contentHtml)) return 'Vui lòng nhập nội dung bài viết.';
    return null;
  };

  // 3. API calls
  const loadPosts = async (): Promise<void> => {
    try {
      setIsLoadingPosts(true);
      setPostsError(null);
      setPosts(await newsApi.fetchPosts());
    } catch (error) {
      setPostsError(errorText(error));
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const startEditPost = async (post: NewsPostMeta): Promise<void> => {
    try {
      setIsLoadingEditingPost(true);
      setPublishError(null);
      setLastSavedPost(null);
      setViewMode('editor');
      const full = await newsApi.fetchPost(post.id);
      setEditingPostId(post.id);
      setDraftPostId(post.id);
      setFields({
        title: full.title,
        date: full.date || todayIsoDate(),
        published: full.published,
        description: full.description || '',
        category: full.category,
        scripture: full.scripture,
        tagsText: full.tags.join(', '),
      });
      setPending(full.pending);
      setReviewNote(full.reviewNote);
      const rawContent = full.content || '';
      setContentHtml(isHtmlContent(rawContent) ? rawContent : markdownToBasicHtml(rawContent));
      setImages([]);
      setExistingImages(full.images || []);
      setCoverName(coverNameOf(full.images || [], full.cover));
      markClean();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setPublishError(errorText(error));
    } finally {
      setIsLoadingEditingPost(false);
    }
  };

  const submitPost = async (): Promise<void> => {
    const validationError = validatePost();
    if (validationError) {
      setPublishError(validationError);
      return;
    }
    try {
      setIsPublishing(true);
      setPublishError(null);
      const input = {
        title: fields.title.trim(),
        date: fields.date,
        description: fields.description.trim(),
        markdown: contentHtml.trim(),
        cover: coverName,
        published: fields.published,
        category: fields.category,
        tags: parseTags(fields.tagsText),
        scripture: fields.category === 'tinh-nguyen' ? fields.scripture : '',
        authorName: profile?.fullName,
      };
      const savedId = await newsApi.savePost(editingPostId, input, images, existingImages, setPublishProgress, draftPostId);

      // Tải lại bài đã lưu để đồng bộ URL ảnh thật vào editor (có thể bấm Chia sẻ Facebook ngay)
      const full = await newsApi.fetchPost(savedId);
      setEditingPostId(savedId);
      setDraftPostId(savedId);
      setContentHtml(full.content);
      setImages([]);
      setExistingImages(full.images || []);
      setCoverName(coverNameOf(full.images || [], full.cover));
      setLastSavedPost({ ...metaOf(savedId, full.cover), title: input.title, scripture: input.scripture, pending: staged, reviewNote: '' });
      setPending(staged);
      setReviewNote('');
      markClean();

      notify(
        staged
          ? 'Đã gửi — bài lên web sau khi Trưởng ban duyệt.'
          : fields.published
          ? editingPostId
            ? 'Đã cập nhật bài viết lên website.'
            : 'Đã đăng bài viết mới lên website!'
          : 'Đã lưu bản nháp.',
      );
      await loadPosts();
    } catch (error) {
      setPublishError(errorText(error));
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  const deletePost = async (post: NewsPostMeta): Promise<void> => {
    const confirmed = await confirm({
      title: 'Xóa bài viết',
      message: `Xóa bài "${post.title}"?\nBài và ảnh trong bài sẽ bị xóa vĩnh viễn, không khôi phục được.`,
      confirmLabel: 'Xóa vĩnh viễn',
      danger: true,
    });
    if (!confirmed) return;
    try {
      setDeletingPostId(post.id);
      await newsApi.deletePost(post.id);
      if (editingPostId === post.id) {
        resetForm();
        setViewMode('list');
      }
      await loadPosts();
      notify('Đã xóa bài viết.');
    } catch (error) {
      setPostsError(errorText(error));
    } finally {
      setDeletingPostId(null);
    }
  };

  // 4. Effects
  useEffect(() => {
    loadPosts();
  }, []);

  // Gợi ý tag: bài viết + ảnh (Khoảnh khắc) + bài giảng; lỗi thì chỉ còn gợi ý từ bài viết.
  useEffect(() => {
    if (viewMode !== 'editor' || !newsApi.isConfigured()) return;
    Promise.all([momentsApi.list().catch(() => []), noteApi.getList().catch(() => [])]).then(([moments, notes]) => {
      setTagPool([...moments.flatMap((m) => m.tags), ...notes.flatMap((n) => n.tags)]);
    });
  }, [viewMode]);

  // 5. Handlers
  const addImages = async (files: FileList): Promise<void> => {
    try {
      setIsCompressing(true);
      setPublishError(null);
      const compressed: CompressedImage[] = [];
      for (const file of Array.from(files)) compressed.push(await compressImage(file));
      setImages((prev) => {
        const existingNames = new Set([...prev.map((i) => i.name), ...existingImages.map((i) => i.name)]);
        const next = [...prev, ...compressed.filter((img) => !existingNames.has(img.name))];
        if (!coverName && next.length > 0) setCoverName(next[0].name);
        return next;
      });
    } catch (error) {
      setPublishError(errorText(error));
    } finally {
      setIsCompressing(false);
    }
  };

  const uploadInlineFiles = async (files: FileList): Promise<{ name: string; url: string }[]> => {
    const results: { name: string; url: string }[] = [];
    for (const file of Array.from(files)) {
      const uploaded = await newsApi.uploadInlineImage(draftPostId, file);
      setExistingImages((prev) => [...prev, uploaded]);
      if (!coverName) setCoverName(uploaded.name);
      results.push({ name: uploaded.name, url: uploaded.id });
    }
    return results;
  };

  const handleUploadCover = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const uploaded = await uploadInlineFiles(files);
      if (uploaded[0]) setCoverName(uploaded[0].name);
    } catch (error) {
      setPublishError(errorText(error));
    }
  };

  const removeImage = (name: string): void => {
    setImages((prev) => prev.filter((img) => img.name !== name));
    if (coverName === name) setCoverName('');
  };

  const insertImageIntoEditor = (name: string): void => {
    const url = resolveImageUrl(name);
    if (url) editorApiRef.current?.insertImage(url, name.replace(/\.[^/.]+$/, ''), '', 'center', name);
  };

  const pickMomentForPost = (moment: Moment) => {
    if (momentsPickerMode === 'cover') {
      setCoverName(moment.url);
      notify('Đã chọn ảnh đại diện từ mục Ảnh.');
    } else if (momentsPickerMode === 'content') {
      editorApiRef.current?.insertImage(moment.url, moment.caption || moment.album, moment.caption, 'center');
    }
    setMomentsPickerMode(null);
  };

  const openShareCurrentPost = () => {
    if (!editingPostId) {
      notify('Hãy lưu hoặc đăng bài viết trước khi chia sẻ lên Facebook.', 'info');
      return;
    }
    setShareTarget(metaOf(editingPostId, coverUrl));
  };

  // 6. Render
  const isDevotion = defaultCategory === 'tinh-nguyen';
  return (
    <div>
      <PageHeader
        title={viewMode === 'list' ? (isDevotion ? 'Tĩnh nguyện' : 'Tin tức') : editingPostId ? 'Sửa bài viết' : 'Viết bài mới'}
        subtitle={
          staged
            ? 'Viết xong bấm "Gửi duyệt" — Trưởng ban xem rồi duyệt, bài mới lên web. Bị trả lại thì sửa theo nhận xét và gửi lại.'
            : isDevotion
            ? 'Bài tĩnh nguyện hằng ngày. Lưu nháp để viết dần, bấm Đăng khi xong.'
            : 'Tin và bài chia sẻ sau mỗi buổi nhóm. Lưu nháp để viết dần, bấm Đăng khi xong, rồi chia sẻ lên Facebook nếu muốn.'
        }
        actions={
          <NewsHeaderActions
            editing={viewMode === 'editor'}
            postCount={posts.length}
            webPath={isDevotion ? '/tinh-nguyen' : '/tin-tuc'}
            onBack={leaveToList}
            onNew={openNewEditor}
          />
        }
      />

      {!newsApi.isConfigured() && (
        <div className="fb-draft-warn" style={{ marginBottom: 16 }}>
          Chưa cấu hình Supabase (<code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code>) — không đăng bài được.
        </div>
      )}

      <StorageBanner refreshKey={posts.length} />

      {viewMode === 'list' ? (
        <NewsPostList
          posts={posts}
          initialCategory={isDevotion ? 'tinh-nguyen' : 'all'}
          isLoading={isLoadingPosts}
          error={postsError}
          editingPostId={editingPostId}
          deletingPostId={deletingPostId}
          onEdit={startEditPost}
          onDelete={deletePost}
          onShare={(post) => setShareTarget(post)}
          canEdit={() => true}
          showCategory
        />
      ) : (
        <>
          {isLoadingEditingPost && <div className="cell-muted" style={{ marginBottom: 12 }}>Đang tải nội dung bài viết…</div>}
          <NewsSavedBanner post={lastSavedPost} onShare={setShareTarget} onNew={openNewEditor} />

          <div className="wp-layout">
            {/* Cột chính (trái): Tiêu đề lớn + Trình soạn thảo Rich Text */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
              <input
                className="wp-title-input"
                value={fields.title}
                placeholder="Thêm tiêu đề bài viết…"
                onChange={(e) => patchFields({ title: e.target.value })}
              />
              <RichTextEditor
                value={contentHtml}
                onChange={setContentHtml}
                minHeight={460}
                postImages={editorImages}
                onUploadImages={uploadInlineFiles}
                onOpenMomentsPicker={() => setMomentsPickerMode('content')}
                editorApiRef={editorApiRef}
              />
            </div>

            {/* Cột phải: Xuất bản, Ảnh đại diện, Mô tả, Thư viện ảnh bài */}
            <aside className="wp-sidebar">
              <NewsPublishCard
                fields={fields}
                onChange={patchFields}
                tagSuggestions={tagSuggestions}
                reviewNote={reviewNote}
                pending={pending}
                error={publishError}
                progress={isPublishing ? publishProgress : ''}
                onPreview={() => setIsPreviewModalOpen(true)}
                onShare={openShareCurrentPost}
              />
              <NewsCoverCard
                coverUrl={coverUrl}
                uploadBlocked={storageBlocked}
                onUpload={handleUploadCover}
                onPickFromMoments={() => setMomentsPickerMode('cover')}
                onRemove={() => setCoverName('')}
              />
              <Card title="Mô tả ngắn (Excerpt)">
                <textarea
                  className="textarea"
                  rows={3}
                  value={fields.description}
                  placeholder="Tóm tắt ngắn hiện ở danh sách Tin tức & thẻ chia sẻ Facebook…"
                  onChange={(e) => patchFields({ description: e.target.value })}
                />
              </Card>
              <NewsImagePicker
                uploadBlocked={storageBlocked}
                images={images}
                existingImages={existingImages}
                coverName={coverName}
                isCompressing={isCompressing}
                onPickFiles={addImages}
                onRemoveImage={removeImage}
                onSetCover={setCoverName}
                onInsertImage={insertImageIntoEditor}
              />
            </aside>
          </div>

          <NewsEditorBar
            dirty={dirty}
            staged={staged}
            saving={isPublishing}
            disabled={isPublishing || isCompressing}
            onCancel={leaveToList}
            onSave={submitPost}
          />
        </>
      )}

      <Modal size="xl" isOpen={isPreviewModalOpen} title="Xem trước bài viết (giao diện trang web)" onClose={() => setIsPreviewModalOpen(false)}>
        <NewsMarkdownPreview
          title={fields.title}
          date={fields.date}
          description={fields.description}
          markdown={contentHtml}
          resolveImageUrl={resolveImageUrl}
          coverUrl={coverUrl}
        />
      </Modal>

      <MomentsPickerModal
        isOpen={momentsPickerMode !== null}
        title={momentsPickerMode === 'cover' ? 'Chọn ảnh đại diện từ mục Ảnh' : 'Chèn ảnh từ mục Ảnh'}
        emptyText="Không có ảnh phù hợp trong mục Ảnh."
        onPick={pickMomentForPost}
        onClose={() => setMomentsPickerMode(null)}
      />

      <FacebookShareModal
        isOpen={shareTarget !== null}
        onClose={() => setShareTarget(null)}
        url={shareTarget ? `${PUBLIC_LANDING_URL}${postPath(shareTarget)}` : PUBLIC_LANDING_URL}
        title={shareTarget?.title ?? ''}
        description={shareTarget?.description ?? ''}
        coverUrl={shareTarget?.cover ?? ''}
        isDraft={shareTarget ? !shareTarget.published : false}
      />
    </div>
  );
};

export default NewsScreen;
