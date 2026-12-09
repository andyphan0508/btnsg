import { useEffect, useMemo, useRef, useState } from 'react';
import {
  blankSiteItem,
  mergeSiteContent,
  sameTag,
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
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import SaveBar from '../../components/SaveBar';
import MomentsPickerModal from '../../components/MomentsPickerModal';
import ViewOnWeb from '../../components/ViewOnWeb';
import FormError from '../../components/FormError';
import SubNav, { ACTIVITY_SUBNAV } from '../../components/SubNav';
import CardEditModal, { type ShowcaseItemMode } from './components/CardEditModal';
import ShowcaseToolbar, { type MinistrySubTab } from './components/ShowcaseToolbar';
import ShowcaseCard from './components/ShowcaseCard';
import SectionHeadingCard from './components/SectionHeadingCard';
import DutiesPanel from './components/DutiesPanel';
import DutyEditModal, { type DutyDraft } from './components/DutyEditModal';
import { sameValue } from '../../utils/format';
import PageHeader from '../../components/PageHeader';

const MANAGED_KEYS = ['home', 'ministries', 'schedule', 'ministryPage', 'duties'] as const;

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
  const [ministrySubTab, setMinistrySubTab] = useState<MinistrySubTab>('cards');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [moments, setMoments] = useState<Moment[]>([]);
  const [pickerCallback, setPickerCallback] = useState<((url: string) => void) | null>(null);

  const [modalState, setModalState] = useState<{ mode: ShowcaseItemMode; index: number | null; item: SiteRecord } | null>(
    null,
  );

  // Duty edit modal (when editing Trang Mục vụ -> Cơ sở & dịch vụ)
  const [dutyModal, setDutyModal] = useState<DutyDraft | null>(null);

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
      setItemImage(target.mode, target.index, await uploadSiteImage(file));
      notify('Đã thay ảnh nền thẻ — nhớ bấm "Lưu thay đổi" để cập nhật web.');
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const openMomentsPicker = (onPicked: (url: string) => void) => setPickerCallback(() => onPicked);

  const setItemImage = (tab: ShowcaseItemMode, index: number, url: string) =>
    setItems(tab, getItems(tab).map((cur, i) => (i === index ? { ...cur, image: url } : cur)));

  const deleteDuty = async (index: number) => {
    const ok = await confirm({
      title: 'Xóa mục cơ sở & dịch vụ',
      message: `Xóa "${String(duties[index]?.title || '')}" khỏi Trang Mục vụ?`,
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (ok) setDuties(duties.filter((_, idx) => idx !== index));
  };

  const applyDuty = () => {
    if (!dutyModal) return;
    if (!String(dutyModal.item.title ?? '').trim()) {
      notify('Vui lòng nhập tên mục.', 'error');
      return;
    }
    if (dutyModal.index === null) setDuties([...duties, dutyModal.item]);
    else setDuties(duties.map((cur, i) => (i === dutyModal.index ? dutyModal.item : cur)));
    setDutyModal(null);
  };

  const homeRecord = (draftContent?.home as SiteRecord | undefined) ?? {};
  const ministryPageRecord = (draftContent?.ministryPage as SiteRecord | undefined) ?? {};
  const activeItems = getItems(activeTab);
  const duties = getDuties();
  const isScheduleOnly = mode === 'schedule';
  const isMinistryOnly = mode === 'ministry';

  return (
    <div>
      <PageHeader
        title={isMinistryOnly ? 'Mục vụ' : 'Sinh hoạt'}
        subtitle={
          isMinistryOnly
            ? 'Các mảng mục vụ và ban ngành đồng hành hiện ở trang Mục vụ: thêm, sửa, đổi ảnh, đổi thứ tự.'
            : 'Bước 1: thẻ của từng hoạt động trên trang chủ (ngày, giờ, ảnh, mô tả, thứ tự). Bước 2: trang riêng của hoạt động — bấm tab "Trang riêng từng hoạt động".'
        }
        actions={<div className="cell-actions">{LANDING_URL && <ViewOnWeb path={activeTab === 'ministry' ? '/muc-vu' : '/sinh-hoat'} />}</div>}
      />

      {isScheduleOnly && <SubNav items={ACTIVITY_SUBNAV} />}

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

      <FormError message={loadError} style={{ marginBottom: 14 }} />

      {isLoading || !draftContent ? (
        !loadError && <LoadingState label="Đang tải dữ liệu trình điều chỉnh…" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ShowcaseToolbar
            mode={mode}
            activeTab={activeTab}
            onTab={setActiveTab}
            subTab={ministrySubTab}
            onSubTab={setMinistrySubTab}
            counts={{ ministry: getItems('ministry').length, schedule: getItems('schedule').length, duties: duties.length }}
            onAdd={() => openAddModal(activeTab)}
            onAddDuty={() => setDutyModal({ index: null, item: { title: '', desc: '', icon: 'home' } })}
          />

          {isMinistryOnly && ministrySubTab === 'duties' ? (
            <DutiesPanel
              ministryPage={ministryPageRecord}
              duties={duties}
              onField={(name, value) => updateSectionField('ministryPage', name, value)}
              onEdit={(i) => setDutyModal({ index: i, item: { ...duties[i] } })}
              onDelete={deleteDuty}
            />
          ) : (
            <>
              <SectionHeadingCard
                tab={activeTab}
                home={homeRecord}
                ministryPage={ministryPageRecord}
                withMinistryPage={isMinistryOnly}
                onField={updateSectionField}
              />
              <div className="showcase-grid">
                {activeItems.map((item, index) => (
                  <ShowcaseCard
                    key={index}
                    item={item}
                    tab={activeTab}
                    preview={resolveCardPreview(item, index)}
                    isFirst={index === 0}
                    isLast={index === activeItems.length - 1}
                    canChangeImage={isSupabaseConfigured}
                    onEdit={() => openEditModal(activeTab, index)}
                    onUpload={() => triggerQuickUpload(activeTab, index)}
                    onPickImage={() =>
                      openMomentsPicker((url) => {
                        setItemImage(activeTab, index, url);
                        notify('Đã chọn ảnh từ mục Ảnh — nhớ bấm "Lưu thay đổi".', 'info');
                      })
                    }
                    onMove={(delta) => moveItem(activeTab, index, delta)}
                    onDelete={() => handleDeleteItem(activeTab, index)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {draftContent && (
        <SaveBar
          dirtyCount={dirtyKeys.length}
          isSaving={isSaving}
          onSave={handleSaveChanges}
          onDiscard={handleDiscard}
          saveLabel={`Lưu thay đổi (${dirtyKeys.length})`}
        />
      )}

      <CardEditModal
        isOpen={modalState !== null}
        mode={modalState?.mode ?? activeTab}
        item={modalState?.item ?? null}
        isNew={modalState?.index === null}
        previewImageUrl={modalState ? resolveCardPreview(modalState.item, modalState.index ?? 0).url : ''}
        allTags={allTags}
        scheduleItems={getItems('schedule')}
        itemIndex={modalState?.index ?? null}
        onClose={() => setModalState(null)}
        onSave={handleModalSave}
        onDelete={modalState && modalState.index !== null ? () => handleDeleteItem(modalState.mode, modalState.index!) : undefined}
        onOpenMomentsPicker={openMomentsPicker}
      />

      <DutyEditModal draft={dutyModal} onChange={setDutyModal} onApply={applyDuty} onClose={() => setDutyModal(null)} />

      <MomentsPickerModal
        isOpen={pickerCallback !== null}
        title="Chọn ảnh nền từ mục Ảnh"
        moments={moments}
        onPick={(m) => {
          pickerCallback?.(m.url);
          setPickerCallback(null);
        }}
        onClose={() => setPickerCallback(null)}
      />
    </div>
  );
};

export default ShowcaseEditorScreen;
