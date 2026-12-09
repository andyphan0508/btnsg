import { useEffect, useMemo, useState } from 'react';
import { FiImage, FiPlus, FiX } from 'react-icons/fi';
import { formatWeekLabel, getIsoWeekInfo, getWeekKey, type Program } from '@btnsg/shared';
import { momentsApi, type Moment } from '../../api/momentsApi';
import { programApi } from '../../api/resourceApi';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchSupabaseExtraBytes } from '../../lib/images';
import { useDialog } from '../../components/DialogProvider';
import { useStorageBlocked } from '../../components/StorageBanner';
import EmptyState from '../../components/EmptyState';
import ViewOnWeb from '../../components/ViewOnWeb';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import Card from '../../components/Card';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';
import { usePagination } from '../../utils/usePagination';
import { useComposeIntent } from '../../utils/useComposeIntent';
import { compressForGallery, isImageFile } from '../../utils/imageCompress';
import MomentEditModal from './components/MomentEditModal';
import MomentBulkModal, { type MomentBulkPatch } from './components/MomentBulkModal';
import MomentStats from './components/MomentStats';
import MomentUploadPanel, { type UploadMeta, type UploadProgress } from './components/MomentUploadPanel';
import MomentLibraryHead, { type GroupMode } from './components/MomentLibraryHead';
import MomentTagChips, { UNTAGGED } from './components/MomentTagChips';
import MomentBulkBar from './components/MomentBulkBar';
import MomentToolbar, { EMPTY_FILTERS, NO_PROGRAM, type MomentFilters } from './components/MomentToolbar';
import MomentGrid, { type MomentGroup } from './components/MomentGrid';
import { programLabelOf } from './components/MomentTile';

/** Số ảnh nén + upload cùng lúc: nhanh hơn tuần tự mà không làm treo máy khi chọn hàng trăm ảnh. */
const UPLOAD_CONCURRENCY = 3;

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const MomentsScreen = () => {
  const { confirm, notify } = useDialog();

  // 1. State
  const [moments, setMoments] = useState<Moment[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [listError, setListError] = useState<string | null>(null);
  const [extraBytes, setExtraBytes] = useState<number>(0);
  // Panel đăng ảnh (mở sẵn khi chưa có ảnh nào, thu gọn được để xem gallery rộng rãi)
  const [showUploadPanel, setShowUploadPanel] = useState<boolean>(false);
  useComposeIntent(() => setShowUploadPanel(true));
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [filters, setFilters] = useState<MomentFilters>(EMPTY_FILTERS);
  const [groupMode, setGroupMode] = useState<GroupMode>('grid');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingMomentId, setEditingMomentId] = useState<string | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // 2. Logic thuần
  const isUploading = progress !== null && progress.done < progress.total;
  const storageBlocked = useStorageBlocked(moments.length);
  const patchFilters = (patch: Partial<MomentFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const albums = useMemo(
    () => [...new Set(moments.map((m) => m.programTitle || m.album).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')),
    [moments],
  );

  const weeks = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of moments) {
      const info = getIsoWeekInfo(m.takenOn);
      if (info && !map.has(info.key)) map.set(info.key, info.label);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [moments]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of moments) for (const tag of m.tags) map.set(tag, (map.get(tag) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'));
  }, [moments]);
  const allTags = useMemo(() => tagCounts.map(([tag]) => tag), [tagCounts]);
  const untaggedCount = useMemo(() => moments.filter((m) => m.tags.length === 0).length, [moments]);

  const visibleMoments = useMemo(() => {
    const { search, week, program, tag, sort } = filters;
    const q = search.trim().toLowerCase();
    const filtered = moments.filter((m) => {
      const prog = m.programTitle || m.album;
      if (week && getWeekKey(m.takenOn) !== week) return false;
      if (program === NO_PROGRAM ? Boolean(prog) : program && prog !== program) return false;
      if (tag === UNTAGGED ? m.tags.length > 0 : tag && !m.tags.includes(tag)) return false;
      if (q) {
        const hay = [m.caption, m.album, m.programTitle, m.takenOn, ...m.tags].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sort === 'oldest') return (a.takenOn || '').localeCompare(b.takenOn || '');
      if (sort === 'program') {
        const cmp = programLabelOf(a).localeCompare(programLabelOf(b), 'vi');
        return cmp !== 0 ? cmp : (b.takenOn || '').localeCompare(a.takenOn || '');
      }
      return (b.takenOn || '').localeCompare(a.takenOn || '');
    });
  }, [moments, filters]);

  const pager = usePagination(visibleMoments, 24, `${JSON.stringify(filters)}|${groupMode}`);

  const groupedMoments = useMemo((): MomentGroup[] | null => {
    if (groupMode === 'grid') return null;
    const map = new Map<string, MomentGroup>();
    for (const m of pager.pageItems) {
      const key = groupMode === 'week' ? getWeekKey(m.takenOn) || 'unknown' : programLabelOf(m);
      const label = groupMode === 'week' ? formatWeekLabel(m.takenOn) : key;
      const bucket = map.get(key) ?? { key, label, items: [] };
      bucket.items.push(m);
      map.set(key, bucket);
    }
    const groups = [...map.values()];
    if (groupMode === 'week') groups.sort((a, b) => (filters.sort === 'oldest' ? a.key.localeCompare(b.key) : b.key.localeCompare(a.key)));
    else groups.sort((a, b) => a.label.localeCompare(b.label, 'vi'));
    return groups;
  }, [pager.pageItems, groupMode, filters.sort]);

  const hasActiveFilters = Boolean(filters.search || filters.week || filters.program || filters.tag);
  const editingIndex = useMemo(
    () => (editingMomentId ? visibleMoments.findIndex((m) => m.id === editingMomentId) : -1),
    [editingMomentId, visibleMoments],
  );
  const editingMoment = editingIndex >= 0 ? visibleMoments[editingIndex] : null;
  const selectedMoments = useMemo(() => moments.filter((m) => selectedIds.has(m.id)), [moments, selectedIds]);

  // 3. API calls
  const loadMoments = async (): Promise<void> => {
    try {
      setIsLoading(true);
      setListError(null);
      const list = await momentsApi.list();
      setMoments(list);
      if (list.length === 0) setShowUploadPanel(true);
    } catch (error) {
      setListError(errorText(error));
    } finally {
      setIsLoading(false);
    }
  };

  const uploadFiles = async (files: File[], meta: UploadMeta): Promise<void> => {
    const images = files.filter(isImageFile);
    if (images.length === 0 || isUploading || storageBlocked) return;
    const queue = [...images];
    const failed: string[] = [];
    let done = 0;
    let bytes = 0;
    setProgress({ done, total: images.length, failed, bytes });

    const worker = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        try {
          const compressed = await compressForGallery(file);
          const moment = await momentsApi.upload(compressed, meta);
          bytes += compressed.full.size + compressed.thumb.size;
          setMoments((prev) => [moment, ...prev]);
        } catch (error) {
          failed.push(`${file.name}: ${errorText(error)}`);
        }
        done += 1;
        setProgress({ done, total: images.length, failed: [...failed], bytes });
      }
    };
    await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
    if (failed.length === 0) notify(`Đã tải lên ${images.length} ảnh vào thư viện.`);
  };

  const saveMomentMeta = async (moment: Moment, patch: Parameters<typeof momentsApi.updateMeta>[1]): Promise<void> => {
    const updated = await momentsApi.updateMeta(moment, patch);
    setMoments((prev) => prev.map((m) => (m.id === moment.id ? updated : m)));
    notify('Đã cập nhật thông tin & phân loại ảnh.');
  };

  const applyBulkUpdate = async (patch: MomentBulkPatch): Promise<void> => {
    const updatedList = await momentsApi.bulkUpdate(selectedMoments, patch);
    const byId = new Map(updatedList.map((m) => [m.id, m]));
    setMoments((prev) => prev.map((m) => byId.get(m.id) ?? m));
    setSelectedIds(new Set());
    notify(`Đã phân loại ${updatedList.length} ảnh.`);
  };

  const deleteMoment = async (moment: Moment): Promise<void> => {
    const confirmed = await confirm({
      title: 'Xóa hình ảnh',
      message: `Xóa ảnh "${moment.caption || programLabelOf(moment)}" khỏi website?\nHành động này không thể hoàn tác.`,
      confirmLabel: 'Xóa ảnh',
      danger: true,
    });
    if (!confirmed) return;
    try {
      setDeletingId(moment.id);
      await momentsApi.remove(moment);
      setMoments((prev) => prev.filter((m) => m.id !== moment.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(moment.id);
        return next;
      });
      if (editingMomentId === moment.id) setEditingMomentId(null);
      notify('Đã xóa ảnh khỏi thư viện.');
    } catch (error) {
      setListError(errorText(error));
    } finally {
      setDeletingId(null);
    }
  };

  const deleteSelectedMoments = async (): Promise<void> => {
    if (selectedMoments.length === 0) return;
    const confirmed = await confirm({
      title: 'Xóa nhiều ảnh',
      message: `Xóa vĩnh viễn ${selectedMoments.length} ảnh đã chọn khỏi website và kho lưu trữ?`,
      confirmLabel: `Xóa ${selectedMoments.length} ảnh`,
      danger: true,
    });
    if (!confirmed) return;
    try {
      setIsBulkDeleting(true);
      await momentsApi.bulkRemove(selectedMoments);
      const removedIds = new Set(selectedMoments.map((m) => m.id));
      setMoments((prev) => prev.filter((m) => !removedIds.has(m.id)));
      setSelectedIds(new Set());
      notify(`Đã xóa ${removedIds.size} ảnh.`);
    } catch (error) {
      setListError(errorText(error));
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // 4. Effects
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    loadMoments();
    fetchSupabaseExtraBytes().then(setExtraBytes).catch(() => {});
    programApi
      .getList()
      .then((list) => setPrograms([...list].sort((a, b) => b.date.localeCompare(a.date))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isUploading) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUploading]);

  // 5. Handlers
  const onToggleSelect = (moment: Moment) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(moment.id)) next.delete(moment.id);
      else next.add(moment.id);
      return next;
    });

  const onToggleAll = () =>
    setSelectedIds(selectedIds.size === visibleMoments.length ? new Set() : new Set(visibleMoments.map((m) => m.id)));

  const step = (delta: number) => {
    const next = visibleMoments[editingIndex + delta];
    if (editingIndex >= 0 && next) setEditingMomentId(next.id);
  };

  // 6. Render
  if (!isSupabaseConfigured) {
    return (
      <EmptyState
        icon={<FiImage />}
        title="Cần cấu hình Supabase"
        hint="Ảnh Khoảnh khắc lưu trên Supabase Storage / R2 — chế độ demo/local chưa hỗ trợ."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Ảnh"
        subtitle="Ảnh các buổi nhóm, hiện ở Thư viện ảnh trên web. Gắn tag (VD: thăm viếng) để ảnh hiện đúng chỗ. Bấm một ảnh để sửa, hoặc chọn nhiều ảnh để gắn tag cùng lúc."
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <ViewOnWeb path="/thu-vien" />
            <button
              type="button"
              className={`btn ${showUploadPanel ? 'btn-outline' : 'btn-primary'}`}
              onClick={() => setShowUploadPanel((v) => !v)}
            >
              {showUploadPanel ? <><FiX /> Thu gọn tải ảnh</> : <><FiPlus /> Tải ảnh mới lên</>}
            </button>
          </div>
        }
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <MomentStats total={moments.length} albums={albums.length} weeks={weeks.length} untagged={untaggedCount} />

        <MomentUploadPanel
          hidden={!showUploadPanel}
          moments={moments}
          extraBytes={extraBytes}
          programs={programs}
          albums={albums}
          allTags={allTags}
          progress={progress}
          isUploading={isUploading}
          storageBlocked={storageBlocked}
          onUpload={uploadFiles}
        />

        <Card>
          <MomentLibraryHead
            visible={visibleMoments.length}
            total={moments.length}
            selected={selectedIds.size}
            groupMode={groupMode}
            onGroupMode={setGroupMode}
            onToggleAll={onToggleAll}
          />
          <MomentTagChips
            total={moments.length}
            untagged={untaggedCount}
            tagCounts={tagCounts}
            active={filters.tag}
            onChange={(tag) => patchFilters({ tag })}
          />
          <MomentBulkBar
            count={selectedIds.size}
            deleting={isBulkDeleting}
            onClassify={() => setIsBulkModalOpen(true)}
            onDelete={deleteSelectedMoments}
            onClear={() => setSelectedIds(new Set())}
          />
          <MomentToolbar filters={filters} weeks={weeks} albums={albums} onChange={patchFilters} />

          <FormError message={listError} />
          {isLoading ? (
            <LoadingState label="Đang tải ảnh…" />
          ) : visibleMoments.length === 0 ? (
            <EmptyState
              icon={<FiImage />}
              title={hasActiveFilters ? 'Không tìm thấy ảnh phù hợp' : 'Chưa có ảnh nào'}
              hint={hasActiveFilters ? 'Thử đổi hoặc xóa bộ lọc phía trên.' : 'Bấm "Tải ảnh mới lên" ở góc phải để thêm ảnh.'}
            />
          ) : (
            <>
              <MomentGrid
                items={pager.pageItems}
                groups={groupedMoments}
                selectedIds={selectedIds}
                deletingId={deletingId}
                onOpen={(m) => setEditingMomentId(m.id)}
                onToggle={onToggleSelect}
                onTag={(tag) => patchFilters({ tag: filters.tag === tag ? '' : tag })}
                onDelete={deleteMoment}
              />
              <Pagination
                page={pager.page}
                totalPages={pager.totalPages}
                pageSize={pager.pageSize}
                total={pager.total}
                unit="ảnh"
                sizes={[24, 48, 96]}
                onPageChange={pager.setPage}
                onPageSizeChange={pager.setPageSize}
              />
            </>
          )}
        </Card>
      </div>

      <MomentEditModal
        moment={editingMoment}
        programs={programs}
        albums={albums}
        allTags={allTags}
        hasPrev={editingIndex > 0}
        hasNext={editingIndex >= 0 && editingIndex < visibleMoments.length - 1}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        onClose={() => setEditingMomentId(null)}
        onSave={saveMomentMeta}
        onDelete={deleteMoment}
      />

      <MomentBulkModal
        isOpen={isBulkModalOpen}
        count={selectedMoments.length}
        programs={programs}
        albums={albums}
        allTags={allTags}
        onClose={() => setIsBulkModalOpen(false)}
        onApply={applyBulkUpdate}
      />
    </div>
  );
};

export default MomentsScreen;
