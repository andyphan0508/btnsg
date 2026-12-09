import { useEffect, useMemo, useState } from 'react';
import { isHtmlContent, markdownToBasicHtml, type Note, type NoteCategory } from '@btnsg/shared';
import { LANDING_URL } from '../../api/siteContentApi';
import { useDirtyGuard } from '../../utils/useDirtyGuard';
import { useComposeIntent } from '../../utils/useComposeIntent';
import ViewOnWeb from '../../components/ViewOnWeb';
import { noteApi } from '../../api/resourceApi';
import { todayIsoDate } from '../../utils/format';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import RichTextEditor from '../../components/RichTextEditor';
import NoteFilters from './components/NoteFilters';
import NoteList from './components/NoteList';
import NoteListToolbar, { type Density, type SortOrder } from './components/NoteListToolbar';
import { deleteStoredUrl } from '../../lib/images';
import { reviewMode } from '../../api/changeRequests';
import NoteMetaForm from './components/NoteMetaForm';
import NotePagination from './components/NotePagination';
import NotePreview from './components/NotePreview';
import { FiArrowLeft, FiCheck, FiExternalLink } from 'react-icons/fi';
import Card from '../../components/Card';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';

type ViewMode = 'list' | 'preview' | 'editor';

const DENSITY_STORAGE_KEY = 'btnsg-notebook-density';

const loadStoredDensity = (): Density => {
  try {
    const stored = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    return stored === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
};

const parseTags = (tagsText: string): string[] => {
  return [...new Set(tagsText.split(',').map((tag) => tag.trim()).filter((tag) => tag !== ''))];
};

const NotebookScreen = () => {
  const { confirm, notify } = useDialog();
  // 1. State — danh sách
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [listError, setListError] = useState<string | null>(null);

  // State — điều hướng list ⇄ preview ⇄ editor
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // State — form soạn
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<NoteCategory>('ghi_chu');
  const [date, setDate] = useState<string>(todayIsoDate());
  const [speaker, setSpeaker] = useState<string>('');
  const [scripture, setScripture] = useState<string>('');
  const [tagsText, setTagsText] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [published, setPublished] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string>('');
  /** Audio lúc mở sửa — lưu xong mà đã đổi/bỏ thì xoá file cũ trong kho cho đỡ tốn dung lượng. */
  const [originalAudioUrl, setOriginalAudioUrl] = useState<string>('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const { dirty, markClean, confirmLeave } = useDirtyGuard(
    JSON.stringify([title, category, date, speaker, scripture, tagsText, content, published, audioUrl]),
  );
  /** Bài vừa lưu xong (hiện banner "Đã lưu" ở trang xem). */
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  // State — lưu / xoá
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [togglingNoteId, setTogglingNoteId] = useState<string | null>(null);

  // State — tìm & lọc (để đối chiếu)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory | 'all'>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // State — sắp xếp, mật độ hiển thị, phân trang
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [density, setDensity] = useState<Density>(loadStoredDensity);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // 2. Logic thuần
  const validateNote = (): string | null => {
    if (!title.trim()) return 'Vui lòng nhập tiêu đề.';
    if (!content.trim()) return 'Vui lòng nhập nội dung.';
    return null;
  };

  const resetForm = (): void => {
    setTitle('');
    setCategory('ghi_chu');
    setDate(todayIsoDate());
    setSpeaker('');
    setScripture('');
    setTagsText('');
    setContent('');
    setPublished(false);
    setAudioUrl('');
    setOriginalAudioUrl('');
    setEditingNoteId(null);
    setSaveError(null);
    markClean();
  };

  const selectedNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((note) => note.tags.forEach((tag) => set.add(tag)));
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return notes
      .filter((note) => categoryFilter === 'all' || note.category === categoryFilter)
      .filter((note) => !activeTag || note.tags.includes(activeTag))
      .filter((note) => {
        if (!keyword) return true;
        const haystack = [note.title, note.content, note.scripture, note.speaker, ...note.tags]
          .filter(Boolean)
          .join(' \n ')
          .toLowerCase();
        return haystack.includes(keyword);
      });
  }, [notes, searchQuery, categoryFilter, activeTag]);

  /** Sắp xếp theo ngày người dùng ghi trong bài (`note.date`) — dùng ngày tạo khi bài chưa có ngày. */
  const sortedNotes = useMemo(() => {
    const factor = sortOrder === 'desc' ? -1 : 1;
    return [...filteredNotes].sort(
      (a, b) => factor * (a.date ?? a.createdAt).localeCompare(b.date ?? b.createdAt),
    );
  }, [filteredNotes, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(sortedNotes.length / pageSize));
  const pagedNotes = useMemo(
    () => sortedNotes.slice((page - 1) * pageSize, page * pageSize),
    [sortedNotes, page, pageSize],
  );

  // 3. API calls
  const loadNotes = async (): Promise<void> => {
    try {
      setIsLoading(true);
      setListError(null);
      const list = await noteApi.getList();
      setNotes(list);
    } catch (error) {
      setListError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const openPreview = (note: Note): void => {
    setSelectedNoteId(note.id);
    setJustSavedId(null);
    setViewMode('preview');
  };

  const openNewNote = (): void => {
    resetForm();
    setSelectedNoteId(null);
    setJustSavedId(null);
    setViewMode('editor');
  };
  useComposeIntent(openNewNote);

  const openEditFromPreview = (): void => {
    if (!selectedNote) return;
    setEditingNoteId(selectedNote.id);
    setTitle(selectedNote.title);
    setCategory(selectedNote.category);
    setDate(selectedNote.date || todayIsoDate());
    setSpeaker(selectedNote.speaker || '');
    setScripture(selectedNote.scripture || '');
    setTagsText(selectedNote.tags.join(', '));
    setContent(isHtmlContent(selectedNote.content) ? selectedNote.content : markdownToBasicHtml(selectedNote.content));
    setPublished(Boolean(selectedNote.published));
    setAudioUrl(selectedNote.audioUrl || '');
    setOriginalAudioUrl(selectedNote.audioUrl || '');
    setSaveError(null);
    setJustSavedId(null);
    markClean();
    setViewMode('editor');
  };

  const backToList = (): void => {
    resetForm();
    setSelectedNoteId(null);
    setViewMode('list');
  };

  /** Hủy soạn: quay lại trang xem (nếu đang sửa bài có sẵn) hoặc về danh sách (nếu đang tạo mới). */
  const cancelEditor = async (): Promise<void> => {
    if (!(await confirmLeave())) return;
    resetForm();
    setViewMode(selectedNoteId ? 'preview' : 'list');
  };

  const submitNote = async (): Promise<void> => {
    const validationError = validateNote();
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    try {
      setIsSaving(true);
      setSaveError(null);

      const payload = {
        title: title.trim(),
        category,
        date: date || undefined,
        speaker: speaker.trim() || undefined,
        scripture: scripture.trim() || undefined,
        tags: parseTags(tagsText),
        content: content.trim(),
        published: category === 'bai_giang' && published,
        audioUrl: category === 'bai_giang' ? audioUrl.trim() || undefined : undefined,
      };

      const saved = editingNoteId ? await noteApi.update(editingNoteId, payload) : await noteApi.create(payload);
      // Chờ duyệt thì bài cũ vẫn dùng file cũ — để "dọn file mồ côi" xoá sau khi duyệt.
      if (!reviewMode() && originalAudioUrl && originalAudioUrl !== payload.audioUrl) {
        // ponytail: file vừa tải lên rồi bấm Hủy không lưu sẽ nằm lại trong kho (chỉ tốn dung lượng).
        await deleteStoredUrl(originalAudioUrl).catch(() => {});
      }

      await loadNotes();
      resetForm();
      setSelectedNoteId(saved.id);
      setJustSavedId(saved.id);
      setViewMode('preview');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteNote = async (note: Note): Promise<void> => {
    const confirmed = await confirm({
      title: 'Xóa ghi chép',
      message: `Xóa "${note.title}"?`,
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!confirmed) return;
    try {
      setDeletingNoteId(note.id);
      await noteApi.remove(note.id);
      if (selectedNoteId === note.id) backToList();
      await loadNotes();
      notify('Đã xóa ghi chép.');
    } catch (error) {
      setListError(error instanceof Error ? error.message : String(error));
    } finally {
      setDeletingNoteId(null);
    }
  };

  const togglePublishNote = async (note: Note): Promise<void> => {
    try {
      setTogglingNoteId(note.id);
      const nextPublished = !note.published;
      await noteApi.update(note.id, { published: nextPublished });
      await loadNotes();
      notify(
        nextPublished
          ? 'Đã công khai bài giảng lên trang /bai-giang!'
          : 'Đã tạm ẩn bài giảng khỏi website.',
      );
    } catch (error) {
      setListError(error instanceof Error ? error.message : String(error));
    } finally {
      setTogglingNoteId(null);
    }
  };

  // 4. Effects
  useEffect(() => {
    loadNotes();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, categoryFilter, activeTag, sortOrder, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DENSITY_STORAGE_KEY, density);
    } catch {
      // bỏ qua khi trình duyệt chặn localStorage (chế độ riêng tư…)
    }
  }, [density]);

  // 5. Handlers
  const toggleTag = (tag: string): void => {
    setActiveTag((prev) => (prev === tag ? null : tag));
  };

  // 6. Render
  if (viewMode === 'editor') {
    return (
      <div>
        <div className="page-head">
          <div>
            <button type="button" className="btn btn-ghost" style={styles.backBtn} onClick={cancelEditor}>
              <FiArrowLeft /> {selectedNoteId ? 'Quay lại xem' : 'Quay lại danh sách'}
            </button>
            <h2>{editingNoteId ? 'Sửa bài' : 'Bài mới'}</h2>
          </div>
        </div>

        <div style={styles.column}>
          <NoteMetaForm
            title={title}
            category={category}
            date={date}
            speaker={speaker}
            scripture={scripture}
            tagsText={tagsText}
            published={published}
            audioUrl={audioUrl}
            onAudioUrlChange={setAudioUrl}
            onTitleChange={setTitle}
            onCategoryChange={(nextCat) => {
              setCategory(nextCat);
              if (!editingNoteId && nextCat === 'bai_giang') setPublished(true);
            }}
            onDateChange={setDate}
            onSpeakerChange={setSpeaker}
            onScriptureChange={setScripture}
            onTagsTextChange={setTagsText}
            onPublishedChange={setPublished}
          />

          <Card title="Nội dung *" style={styles.contentCard}>
            <RichTextEditor
              value={content}
              onChange={setContent}
              minHeight={420}
              placeholder="Soạn nội dung bài giảng hoặc ghi chép tại đây…"
            />
          </Card>

          <FormError message={saveError} />

          <div className="sticky-actions">
            <span className={dirty ? 'save-state dirty' : 'save-state'}>{dirty ? '● Chưa lưu' : '✓ Đã lưu'}</span>
            <button type="button" className="btn btn-outline" onClick={cancelEditor}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" disabled={isSaving} onClick={submitNote}>
              {isSaving ? 'Đang lưu…' : <><FiCheck /> Lưu</>}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (viewMode === 'preview') {
    return (
      <div>
        <div className="page-head">
          <div>
            <button type="button" className="btn btn-ghost" style={styles.backBtn} onClick={backToList}>
              <FiArrowLeft /> Quay lại danh sách
            </button>
          </div>
        </div>

        {justSavedId === selectedNoteId && selectedNote && (
          <div className="wp-saved-banner">
            <span>Đã lưu.</span>
            {selectedNote.category === 'bai_giang' && selectedNote.published && LANDING_URL && (
              <a
                href={`${LANDING_URL}/bai-giang/${selectedNote.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
              >
                <FiExternalLink /> Xem trên web
              </a>
            )}
          </div>
        )}

        {selectedNote ? (
          <NotePreview note={selectedNote} onEdit={openEditFromPreview} />
        ) : (
          <LoadingState label="Đang tải ghi chép…" />
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Bài giảng"
        subtitle={"Bài giảng và ghi chép. Bài giảng bật \"Công khai\" sẽ hiện ở trang Bài giảng trên web; ghi chép riêng thì chỉ Ban xem được."}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <ViewOnWeb path="/bai-giang" />
            <button type="button" className="btn btn-primary" onClick={openNewNote}>
              + Bài mới
            </button>
          </div>
        }
      />

      <div style={styles.column}>
        <NoteFilters
          searchQuery={searchQuery}
          categoryFilter={categoryFilter}
          activeTag={activeTag}
          allTags={allTags}
          onSearchQueryChange={setSearchQuery}
          onCategoryFilterChange={setCategoryFilter}
          onTagClick={toggleTag}
        />

        <FormError message={listError} />
        {isLoading ? (
          <LoadingState />
        ) : (
          <>
            <NoteListToolbar
              resultCount={sortedNotes.length}
              sortOrder={sortOrder}
              density={density}
              onSortOrderChange={setSortOrder}
              onDensityChange={setDensity}
            />
            <NoteList
              notes={pagedNotes}
              totalCount={notes.length}
              deletingNoteId={deletingNoteId}
              togglingNoteId={togglingNoteId}
              density={density}
              onOpen={openPreview}
              onDelete={deleteNote}
              onTogglePublish={togglePublishNote}
            />
            <NotePagination
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default NotebookScreen;

const styles = {
  column: { display: 'flex', flexDirection: 'column' as const, gap: 16 },
  backBtn: { padding: '4px 10px 4px 4px', marginBottom: 8 },
  contentCard: { flex: 1 },
};
