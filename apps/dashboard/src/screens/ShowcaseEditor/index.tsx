import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiArrowDown,
  FiArrowUp,
  FiEdit2,
  FiExternalLink,
  FiImage,
  FiPlus,
  FiSave,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';
import {
  blankSiteItem,
  mergeSiteContent,
  sameTag,
  SITE_ICON_OPTIONS,
  SITE_SECTIONS,
  toSiteImageUrl,
  type SiteContent,
  type SiteRecord,
} from '@btnsg/shared';
import { momentsApi, type Moment } from '../../api/momentsApi';
import { LANDING_URL, siteContentApi } from '../../api/siteContentApi';
import { useAuth } from '../../auth/AuthContext';
import { uploadSiteImage } from '../../lib/images';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useDialog } from '../../ui/DialogProvider';
import LoadingState from '../../ui/LoadingState';
import Modal from '../../ui/Modal';
import CardEditModal, { type ShowcaseItemMode } from './components/CardEditModal';

const MANAGED_KEYS = ['home', 'ministries', 'schedule', 'ministryPage', 'duties'] as const;
const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type ShowcaseEditorProps = {
  mode?: ShowcaseItemMode;
};

const ShowcaseEditorScreen = ({ mode }: ShowcaseEditorProps) => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();
  const quickFileInputRef = useRef<HTMLInputElement>(null);
  const quickUploadTargetRef = useRef<{ mode: ShowcaseItemMode; index: number } | null>(null);

  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [draftContent, setDraftContent] = useState<SiteContent | null>(null);
  const [activeTab, setActiveTab] = useState<ShowcaseItemMode>(mode ?? 'schedule');
  const [ministrySubTab, setMinistrySubTab] = useState<'cards' | 'duties'>('cards');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [moments, setMoments] = useState<Moment[]>([]);
  const [pickerCallback, setPickerCallback] = useState<((url: string) => void) | null>(null);
  const [pickerSearch, setPickerSearch] = useState<string>('');

  const [modalState, setModalState] = useState<{ mode: ShowcaseItemMode; index: number | null; item: SiteRecord } | null>(
    null,
  );

  // Duty edit modal (when editing Trang Mục vụ -> Cơ sở & dịch vụ)
  const [dutyModal, setDutyModal] = useState<{ index: number | null; item: SiteRecord } | null>(null);

  useEffect(() => {
    if (mode) setActiveTab(mode);
  }, [mode]);

  const cleanDraft = useMemo(() => (draftContent ? mergeSiteContent(draftContent) : null), [draftContent]);

  const dirtyKeys = useMemo(() => {
    if (!cleanDraft || !savedContent) return [] as string[];
    return MANAGED_KEYS.filter((key) => !sameValue(cleanDraft[key], savedContent[key]));
  }, [cleanDraft, savedContent]);

  const allTags = useMemo(
    () => [...new Set(moments.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b, 'vi')),
    [moments],
  );

  const fetchAll = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const merged = mergeSiteContent(await siteContentApi.getAll());
      setSavedContent(merged);
      setDraftContent(merged);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    if (isSupabaseConfigured) {
      momentsApi
        .list()
        .then(setMoments)
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (dirtyKeys.length === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyKeys.length]);

  const resolveCardPreview = (item: SiteRecord, index: number): { url: string; badge: string } => {
    const own = toSiteImageUrl(item.image, 900);
    if (own) return { url: own, badge: 'Ảnh riêng' };
    const tag = String(item.tag ?? '').trim();
    if (tag) {
      const matched = moments.find((m) => m.tags.some((t) => sameTag(t, tag)));
      if (matched) return { url: matched.thumbUrl, badge: `Tag: #${tag}` };
      return { url: '', badge: `Tag: #${tag} (chưa có ảnh)` };
    }
    const spread = moments[index % Math.max(1, moments.length)];
    if (spread) return { url: spread.thumbUrl, badge: 'Ảnh tự động từ thư viện' };
    return { url: '', badge: 'Chưa gắn ảnh' };
  };

  const sectionKeyOf = (tab: ShowcaseItemMode) => (tab === 'ministry' ? 'ministries' : 'schedule');

  const getItems = (tab: ShowcaseItemMode): SiteRecord[] => {
    if (!draftContent) return [];
    const list = draftContent[sectionKeyOf(tab)];
    return Array.isArray(list) ? list : [];
  };

  const setItems = (tab: ShowcaseItemMode, next: SiteRecord[]) => {
    const key = sectionKeyOf(tab);
    setDraftContent((prev) => (prev ? { ...prev, [key]: next } : prev));
  };

  const updateSectionField = (sectionKey: 'home' | 'ministryPage', fieldName: string, value: unknown) => {
    setDraftContent((prev) => {
      if (!prev) return prev;
      const cur = (prev[sectionKey] as SiteRecord) ?? {};
      return { ...prev, [sectionKey]: { ...cur, [fieldName]: value } };
    });
  };

  const getDuties = (): SiteRecord[] => {
    if (!draftContent || !Array.isArray(draftContent.duties)) return [];
    return draftContent.duties;
  };

  const setDuties = (next: SiteRecord[]) => {
    setDraftContent((prev) => (prev ? { ...prev, duties: next } : prev));
  };

  const handleSaveChanges = async () => {
    if (!cleanDraft || dirtyKeys.length === 0) return;
    try {
      setIsSaving(true);
      const changes = Object.fromEntries(dirtyKeys.map((key) => [key, cleanDraft[key]]));
      await siteContentApi.save(changes, profile?.fullName ?? '');
      setSavedContent((prev) => (prev ? { ...prev, ...changes } : prev));
      setDraftContent((prev) => (prev ? { ...prev, ...changes } : prev));
      notify(
        activeTab === 'ministry'
          ? 'Đã lưu cập nhật Trang Mục vụ lên website!'
          : 'Đã lưu cập nhật Nhịp sinh hoạt lên website!',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: 'Hủy thay đổi',
      message: 'Bỏ toàn bộ chỉnh sửa chưa lưu ở màn hình này?',
      confirmLabel: 'Bỏ thay đổi',
      danger: true,
    });
    if (!ok) return;
    setDraftContent(savedContent);
  };

  const openAddModal = (tab: ShowcaseItemMode) => {
    const spec = SITE_SECTIONS.find((s) => s.key === sectionKeyOf(tab))!;
    const item = blankSiteItem(spec);
    item.link = tab === 'ministry' ? '/muc-vu' : '/sinh-hoat';
    setModalState({ mode: tab, index: null, item });
  };

  const openEditModal = (tab: ShowcaseItemMode, index: number) => {
    const items = getItems(tab);
    setModalState({ mode: tab, index, item: items[index] });
  };

  const handleModalSave = (nextItem: SiteRecord) => {
    if (!modalState) return;
    const items = getItems(modalState.mode);
    if (modalState.index === null) {
      setItems(modalState.mode, [...items, nextItem]);
      notify('Đã thêm mục mới — bấm "Lưu thay đổi" để đăng lên web.', 'info');
    } else {
      setItems(
        modalState.mode,
        items.map((cur, i) => (i === modalState.index ? nextItem : cur)),
      );
    }
  };

  const handleDeleteItem = async (tab: ShowcaseItemMode, index: number) => {
    const items = getItems(tab);
    const label = String(items[index]?.[tab === 'ministry' ? 'title' : 'what'] || `#${index + 1}`);
    const ok = await confirm({
      title: tab === 'ministry' ? 'Xóa mảng mục vụ' : 'Xóa buổi sinh hoạt',
      message: `Xóa "${label}" khỏi danh sách?`,
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    setItems(
      tab,
      items.filter((_, i) => i !== index),
    );
    if (modalState?.mode === tab && modalState.index === index) setModalState(null);
  };

  const moveItem = (tab: ShowcaseItemMode, index: number, delta: -1 | 1) => {
    const items = [...getItems(tab)];
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    setItems(tab, items);
  };

  const triggerQuickUpload = (tab: ShowcaseItemMode, index: number) => {
    quickUploadTargetRef.current = { mode: tab, index };
    quickFileInputRef.current?.click();
  };

  const handleQuickFilePicked = async (file: File | undefined) => {
    const target = quickUploadTargetRef.current;
    quickUploadTargetRef.current = null;
    if (!file || !target) return;
    try {
      const url = await uploadSiteImage(file);
      const items = getItems(target.mode);
      setItems(
        target.mode,
        items.map((cur, i) => (i === target.index ? { ...cur, image: url } : cur)),
      );
      notify('Đã thay ảnh nền thẻ — nhớ bấm "Lưu thay đổi" để cập nhật web.');
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const openMomentsPicker = (onPicked: (url: string) => void) => {
    setPickerSearch('');
    setPickerCallback(() => onPicked);
  };

  const filteredMoments = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return moments.slice(0, 48);
    return moments
      .filter((m) => [m.caption, m.album, m.programTitle, ...m.tags].join(' ').toLowerCase().includes(q))
      .slice(0, 48);
  }, [moments, pickerSearch]);

  const homeRecord = (draftContent?.home as SiteRecord | undefined) ?? {};
  const ministryPageRecord = (draftContent?.ministryPage as SiteRecord | undefined) ?? {};
  const activeItems = getItems(activeTab);
  const duties = getDuties();
  const isScheduleOnly = mode === 'schedule';
  const isMinistryOnly = mode === 'ministry';

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Trình điều chỉnh</span>
          <h2>
            {isScheduleOnly
              ? 'Nhịp sinh hoạt mỗi tuần'
              : isMinistryOnly
                ? 'Trang Mục vụ & Ban ngành'
                : 'Mục vụ & Nhịp sinh hoạt'}
          </h2>
          <p className="page-sub">
            {isMinistryOnly
              ? 'Chỉnh sửa tiêu đề, thêm/xóa/sửa các mảng mục vụ, đổi hình ảnh, trang đích và quản lý cơ sở & ban ngành đồng hành.'
              : 'Thay đổi hình ảnh nền, mô tả, thứ tự và trang đích khi nhấn vào từng thẻ sinh hoạt hàng tuần.'}
          </p>
        </div>

        <div className="cell-actions">
          {LANDING_URL && (
            <a
              href={activeTab === 'ministry' ? `${LANDING_URL}/muc-vu` : `${LANDING_URL}/sinh-hoat`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              <FiExternalLink /> Xem trên web
            </a>
          )}
          <button type="button" className="btn btn-ghost" disabled={dirtyKeys.length === 0 || isSaving} onClick={handleDiscard}>
            Hủy thay đổi
          </button>
          <button type="button" className="btn btn-primary" disabled={dirtyKeys.length === 0 || isSaving} onClick={handleSaveChanges}>
            <FiSave /> {isSaving ? 'Đang lưu…' : dirtyKeys.length > 0 ? `Lưu thay đổi (${dirtyKeys.length})` : 'Đã lưu'}
          </button>
        </div>
      </div>

      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        hidden
        onChange={(e) => {
          handleQuickFilePicked(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {loadError && (
        <div className="form-error" style={{ marginBottom: 14 }}>
          {loadError}
        </div>
      )}

      {isLoading || !draftContent ? (
        !loadError && <LoadingState label="Đang tải dữ liệu trình điều chỉnh…" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Thanh điều hướng tab */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            {!mode ? (
              <div className="segmented" role="tablist">
                <button
                  type="button"
                  className={activeTab === 'ministry' ? 'active' : undefined}
                  onClick={() => setActiveTab('ministry')}
                >
                  Các mảng Mục vụ ({getItems('ministry').length})
                </button>
                <button
                  type="button"
                  className={activeTab === 'schedule' ? 'active' : undefined}
                  onClick={() => setActiveTab('schedule')}
                >
                  Nhịp sinh hoạt mỗi tuần ({getItems('schedule').length})
                </button>
              </div>
            ) : isMinistryOnly ? (
              <div className="segmented" role="tablist">
                <button
                  type="button"
                  className={ministrySubTab === 'cards' ? 'active' : undefined}
                  onClick={() => setMinistrySubTab('cards')}
                >
                  Các mảng Mục vụ ({activeItems.length})
                </button>
                <button
                  type="button"
                  className={ministrySubTab === 'duties' ? 'active' : undefined}
                  onClick={() => setMinistrySubTab('duties')}
                >
                  Cơ sở & Ban ngành đồng hành ({duties.length})
                </button>
              </div>
            ) : (
              <div className="cell-muted" style={{ fontSize: '0.88rem' }}>
                Đang hiển thị <strong>{activeItems.length}</strong> thẻ nhịp sinh hoạt
              </div>
            )}

            {isMinistryOnly && ministrySubTab === 'duties' ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDutyModal({ index: null, item: { title: '', desc: '', icon: 'home' } })}
              >
                <FiPlus /> Thêm cơ sở / dịch vụ
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => openAddModal(activeTab)}>
                <FiPlus /> {activeTab === 'ministry' ? 'Thêm mảng mục vụ' : 'Thêm buổi sinh hoạt'}
              </button>
            )}
          </div>

          {isMinistryOnly && ministrySubTab === 'duties' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="card-title">Quản lý Cơ sở & Dịch vụ</div>
                <div className="field" style={{ marginBottom: 14 }}>
                  <label className="field-label">Tiêu đề khối (*chữ* để nhấn màu)</label>
                  <input
                    className="input"
                    value={String(ministryPageRecord.dutiesTitle ?? '')}
                    onChange={(e) => updateSectionField('ministryPage', 'dutiesTitle', e.target.value)}
                  />
                </div>
                <div className="duties-editor-list">
                  {duties.map((d, i) => (
                    <div key={i} className="duty-editor-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>{String(d.title || '(Chưa có tên)')}</strong>
                        <p className="cell-muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                          {String(d.desc || '')}
                        </p>
                      </div>
                      <div className="cell-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setDutyModal({ index: i, item: { ...d } })}
                        >
                          <FiEdit2 /> Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Xóa mục cơ sở & dịch vụ',
                              message: `Xóa "${String(d.title || '')}" khỏi Trang Mục vụ?`,
                              confirmLabel: 'Xóa',
                              danger: true,
                            });
                            if (ok) setDuties(duties.filter((_, idx) => idx !== i));
                          }}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="card-title">Các ban ngành đồng hành trong Hội Thánh</div>
                <div className="form-grid">
                  <div className="field" style={{ margin: 0 }}>
                    <label className="field-label">Tiêu đề khối</label>
                    <input
                      className="input"
                      value={String(ministryPageRecord.partnersTitle ?? '')}
                      onChange={(e) => updateSectionField('ministryPage', 'partnersTitle', e.target.value)}
                    />
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label className="field-label">Danh sách ban ngành (mỗi dòng một ban)</label>
                    <textarea
                      className="textarea"
                      rows={5}
                      value={
                        Array.isArray(ministryPageRecord.partners)
                          ? (ministryPageRecord.partners as string[]).join('\n')
                          : ''
                      }
                      onChange={(e) =>
                        updateSectionField(
                          'ministryPage',
                          'partners',
                          e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Chỉnh tiêu đề & mô tả khối */}
              <div className="card">
                <div className="card-title">
                  {activeTab === 'ministry'
                    ? 'Tiêu đề & Mô tả Mục vụ (Trang chủ + Đầu trang /muc-vu)'
                    : 'Tiêu đề khối Nhịp sinh hoạt (Trang chủ)'}
                </div>
                <div className="form-grid">
                  <div className="field" style={{ margin: 0 }}>
                    <label className="field-label">Tiêu đề khối (*chữ* để nhấn màu cam đất nghiêng)</label>
                    <input
                      className="input"
                      value={String(homeRecord[activeTab === 'ministry' ? 'ministriesTitle' : 'scheduleTitle'] ?? '')}
                      onChange={(e) =>
                        updateSectionField('home', activeTab === 'ministry' ? 'ministriesTitle' : 'scheduleTitle', e.target.value)
                      }
                    />
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label className="field-label">Mô tả dẫn</label>
                    <input
                      className="input"
                      value={String(homeRecord[activeTab === 'ministry' ? 'ministriesLead' : 'scheduleLead'] ?? '')}
                      onChange={(e) =>
                        updateSectionField('home', activeTab === 'ministry' ? 'ministriesLead' : 'scheduleLead', e.target.value)
                      }
                    />
                  </div>
                  {isMinistryOnly && (
                    <>
                      <div className="field" style={{ margin: 0 }}>
                        <label className="field-label">Tiêu đề lớn trang /muc-vu</label>
                        <input
                          className="input"
                          value={String(ministryPageRecord.pageTitle ?? '')}
                          onChange={(e) => updateSectionField('ministryPage', 'pageTitle', e.target.value)}
                        />
                      </div>
                      <div className="field" style={{ margin: 0 }}>
                        <label className="field-label">Mô tả trang /muc-vu</label>
                        <input
                          className="input"
                          value={String(ministryPageRecord.pageLead ?? '')}
                          onChange={(e) => updateSectionField('ministryPage', 'pageLead', e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Lưới thẻ trực quan */}
              <div className="showcase-grid">
                {activeItems.map((item, index) => {
                  const preview = resolveCardPreview(item, index);
                  const title =
                    activeTab === 'ministry' ? String(item.title || '(Chưa đặt tên)') : String(item.what || '(Chưa đặt tên)');
                  const sub = activeTab === 'ministry' ? String(item.desc || '') : String(item.note || '');
                  const eyebrow =
                    activeTab === 'ministry'
                      ? String(item.kind || 'Mục vụ')
                      : `${String(item.day || '')} · ${String(item.time || '')}`;
                  const linkTarget = String(item.link || '').trim() || (activeTab === 'ministry' ? '/muc-vu' : '/sinh-hoat');

                  return (
                    <article className="showcase-card" key={index}>
                      <div className="showcase-card-cover">
                        {preview.url ? (
                          <img src={preview.url} alt={title} loading="lazy" />
                        ) : (
                          <div className="showcase-card-empty">
                            <FiImage size={26} />
                          </div>
                        )}
                        <div className="showcase-card-scrim">
                          <span className="showcase-card-eyebrow">{eyebrow}</span>
                          <h3>{title}</h3>
                          {sub && <p>{sub}</p>}
                        </div>
                        <span className="showcase-card-badge">
                          {preview.badge} · → {linkTarget}
                        </span>
                      </div>

                      <div className="showcase-card-actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(activeTab, index)}>
                          <FiEdit2 /> Sửa & đổi ảnh
                        </button>
                        {isSupabaseConfigured && (
                          <>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              title="Tải ảnh mới từ máy"
                              onClick={() => triggerQuickUpload(activeTab, index)}
                            >
                              <FiUploadCloud />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              title="Chọn từ Khoảnh khắc"
                              onClick={() =>
                                openMomentsPicker((url) => {
                                  const next = getItems(activeTab).map((cur, i) => (i === index ? { ...cur, image: url } : cur));
                                  setItems(activeTab, next);
                                  notify('Đã chọn ảnh từ Khoảnh khắc — nhớ bấm "Lưu thay đổi".', 'info');
                                })
                              }
                            >
                              <FiImage />
                            </button>
                          </>
                        )}
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={index === 0}
                            aria-label="Di chuyển lên"
                            onClick={() => moveItem(activeTab, index, -1)}
                          >
                            <FiArrowUp />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={index === activeItems.length - 1}
                            aria-label="Di chuyển xuống"
                            onClick={() => moveItem(activeTab, index, 1)}
                          >
                            <FiArrowDown />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label="Xóa"
                            onClick={() => handleDeleteItem(activeTab, index)}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      <CardEditModal
        isOpen={modalState !== null}
        mode={modalState?.mode ?? activeTab}
        item={modalState?.item ?? null}
        isNew={modalState?.index === null}
        previewImageUrl={modalState ? resolveCardPreview(modalState.item, modalState.index ?? 0).url : ''}
        allTags={allTags}
        onClose={() => setModalState(null)}
        onSave={handleModalSave}
        onDelete={
          modalState && modalState.index !== null
            ? () => handleDeleteItem(modalState.mode, modalState.index!)
            : undefined
        }
        onOpenMomentsPicker={openMomentsPicker}
      />

      {/* Modal sửa Cơ sở & Dịch vụ */}
      <Modal
        size="sm"
        isOpen={dutyModal !== null}
        title={dutyModal?.index === null ? 'Thêm cơ sở / dịch vụ' : 'Chỉnh sửa cơ sở / dịch vụ'}
        onClose={() => setDutyModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setDutyModal(null)}>
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!dutyModal) return;
                if (!String(dutyModal.item.title ?? '').trim()) {
                  notify('Vui lòng nhập tên mục.', 'error');
                  return;
                }
                if (dutyModal.index === null) setDuties([...duties, dutyModal.item]);
                else setDuties(duties.map((cur, i) => (i === dutyModal.index ? dutyModal.item : cur)));
                setDutyModal(null);
              }}
            >
              Áp dụng
            </button>
          </>
        }
      >
        {dutyModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">Tên cơ sở / dịch vụ *</label>
              <input
                className="input"
                value={String(dutyModal.item.title ?? '')}
                onChange={(e) => setDutyModal({ ...dutyModal, item: { ...dutyModal.item, title: e.target.value } })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">Biểu tượng</label>
              <select
                className="select"
                value={String(dutyModal.item.icon ?? 'home')}
                onChange={(e) => setDutyModal({ ...dutyModal, item: { ...dutyModal.item, icon: e.target.value } })}
              >
                {SITE_ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="field-label">Mô tả</label>
              <textarea
                className="textarea"
                rows={3}
                value={String(dutyModal.item.desc ?? '')}
                onChange={(e) => setDutyModal({ ...dutyModal, item: { ...dutyModal.item, desc: e.target.value } })}
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        size="lg"
        isOpen={pickerCallback !== null}
        title="Chọn ảnh nền từ Thư viện Khoảnh khắc"
        onClose={() => setPickerCallback(null)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            className="input"
            value={pickerSearch}
            placeholder="Tìm theo chương trình, chú thích, tag…"
            onChange={(e) => setPickerSearch(e.target.value)}
          />
          {filteredMoments.length === 0 ? (
            <div className="cell-muted">Chưa có ảnh phù hợp trong Khoảnh khắc.</div>
          ) : (
            <div className="moments-picker-grid">
              {filteredMoments.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="moments-picker-item"
                  onClick={() => {
                    pickerCallback?.(m.url);
                    setPickerCallback(null);
                  }}
                >
                  <img src={m.thumbUrl} alt={m.caption || m.album} loading="lazy" />
                  <span>{m.caption || m.programTitle || m.album || 'Khoảnh khắc'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default ShowcaseEditorScreen;
