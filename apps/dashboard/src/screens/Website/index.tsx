import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { mergeSiteContent, SITE_PAGES, SITE_SECTIONS, type SiteContent, type SiteRecord } from '@btnsg/shared';
import { siteContentApi } from '../../api/siteContentApi';
import { momentsApi, type Moment } from '../../api/momentsApi';
import { isSupabaseConfigured } from '../../lib/supabase';
import { TAG_DATALIST_ID } from './components/FieldInput';
import { useAuth } from '../../auth/AuthContext';
import LoadingState from '../../components/LoadingState';
import { useDialog } from '../../components/DialogProvider';
import SaveBar from '../../components/SaveBar';
import Modal from '../../components/Modal';
import PreviewFrame from './components/PreviewFrame';
import ViewOnWeb from '../../components/ViewOnWeb';
import { ADVANCED_WEBSITE_PATH, findNavItem } from '../../layout/nav';
import SectionEditor, { type EditLang } from './components/SectionEditor';
import { sameValue } from '../../utils/format';

/** Mục đã có màn hình riêng để sửa — ở tab tiếng Việt chỉ hiện thẻ dẫn sang đó. */
const DEDICATED_SCREENS: Record<string, { name: string; to: string }> = {
  schedule: { name: 'Sinh hoạt', to: '/trinh-dieu-chinh/sinh-hoat' },
  ministries: { name: 'Mục vụ', to: '/trinh-dieu-chinh/muc-vu' },
  duties: { name: 'Mục vụ', to: '/trinh-dieu-chinh/muc-vu' },
  videos: { name: 'Video', to: '/video' },
  // themeYear, ministryPage, home: màn hình riêng chỉ sửa một phần ô nên vẫn giữ form đầy đủ ở đây.
};


const WebsiteScreen = () => {
  // 1. State declarations
  const { confirm, notify } = useDialog();
  const { profile } = useAuth();
  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [draftContent, setDraftContent] = useState<SiteContent | null>(null);
  const { pageId } = useParams();
  const navigate = useNavigate();
  const [isNarrow, setIsNarrow] = useState<boolean>(() => window.matchMedia('(max-width: 767px)').matches);
  const [editLang, setEditLang] = useState<EditLang>('vi');
  const [isLoadingContent, setIsLoadingContent] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [momentTags, setMomentTags] = useState<string[]>([]);
  const [pickerCallback, setPickerCallback] = useState<((url: string) => void) | null>(null);
  const [pickerSearch, setPickerSearch] = useState<string>('');

  // 2. Logic functions
  /** Bản nháp đã chuẩn hoá (bỏ dòng trống, chặn link lạ…) — đúng thứ sẽ lưu và gửi sang xem trước. */
  const cleanDraft = useMemo(() => (draftContent ? mergeSiteContent(draftContent) : null), [draftContent]);

  const dirtyKeys = useMemo(() => {
    if (!cleanDraft || !savedContent) return new Set<string>();
    return new Set(SITE_SECTIONS.filter((s) => !sameValue(cleanDraft[s.key], savedContent[s.key])).map((s) => s.key));
  }, [cleanDraft, savedContent]);

  const [searchParams] = useSearchParams();
  // Mở từ chế độ nâng cao (tab) thì giữ nguyên 12 tab, kể cả trang có mục riêng trong menu.
  const advanced = searchParams.has('nang-cao');
  const activePage = SITE_PAGES.find((page) => page.id === pageId) ?? SITE_PAGES[0];
  // Trang có mục riêng trong menu → chỉ hiện trang đó. Không có → chế độ nâng cao với đủ 12 phần.
  const focusItem = pageId && !advanced ? findNavItem(`/website/${pageId}`) : undefined;
  const openPage = (id: string) => navigate(`/website/${id}?nang-cao`);

  // 3. API call functions
  const fetchContent = async (): Promise<boolean> => {
    try {
      setIsLoadingContent(true);
      setLoadError(null);
      const merged = mergeSiteContent(await siteContentApi.getAll());
      setSavedContent(merged);
      setDraftContent(merged);
      return true;
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      setIsLoadingContent(false);
    }
  };

  const saveChanges = async (): Promise<boolean> => {
    if (!cleanDraft || dirtyKeys.size === 0) return false;
    const changes = Object.fromEntries([...dirtyKeys].map((key) => [key, cleanDraft[key]]));

    try {
      setIsSaving(true);
      setSaveError(null);
      await siteContentApi.save(changes, profile?.fullName ?? '');
      setSavedContent((prev) => ({ ...prev, ...changes }));
      setDraftContent((prev) => ({ ...prev, ...changes }));
      const text = `Đã lưu ${dirtyKeys.size} mục — trang công khai cập nhật sau tối đa 1 phút.`;
      setSavedNotice(text);
      notify(text);
      return true;
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setSaveError(text);
      notify(`Chưa lưu được: ${text}`, 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // 4. Effects
  useEffect(() => {
    fetchContent();
    // Gợi ý cho ô "tag": các tag đang có trên ảnh Khoảnh khắc.
    if (isSupabaseConfigured) {
      momentsApi
        .list()
        .then((list) => {
          setMoments(list);
          setMomentTags([...new Set(list.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b, 'vi')));
        })
        .catch(() => {});
    }
  }, []);

  // Còn thay đổi chưa lưu → hỏi lại trước khi đóng / tải lại tab.
  useEffect(() => {
    if (dirtyKeys.size === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyKeys.size]);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (dirtyKeys.size > 0) setSavedNotice(null);
  }, [dirtyKeys.size]);

  // 5. Handlers
  const handleSectionChange = (key: string, value: SiteRecord | SiteRecord[]) => {
    setDraftContent((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  /** Link sang màn hình riêng: có thay đổi chưa lưu thì hỏi trước, tránh mất bản nháp. */
  const guardLeave = async (event: React.MouseEvent, to: string) => {
    if (dirtyKeys.size === 0) return;
    event.preventDefault();
    const ok = await confirm({
      title: 'Thay đổi chưa lưu',
      message: 'Bỏ các thay đổi chưa lưu và mở màn hình khác?',
      confirmLabel: 'Bỏ thay đổi',
      danger: true,
    });
    if (ok) navigate(to);
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: 'Hủy thay đổi',
      message: 'Bỏ mọi thay đổi chưa lưu?',
      confirmLabel: 'Bỏ thay đổi',
      danger: true,
    });
    if (!ok) return;
    setDraftContent(savedContent);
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

  // 6. Render
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>{focusItem ? focusItem.label : 'Toàn bộ nội dung web'}</h2>
          <p className="page-sub">
            {focusItem
              ? 'Sửa chữ và ảnh của trang. Khung bên phải là bản xem trước; bấm Lưu ở cuối màn hình để đăng.'
              : 'Mọi phần chữ và ảnh của website, kể cả menu và thứ tự các khối. Các trang hay sửa đã có sẵn trong menu "Sửa trang web".'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {focusItem && (
            <Link to={ADVANCED_WEBSITE_PATH} className="btn btn-ghost" onClick={(event) => guardLeave(event, ADVANCED_WEBSITE_PATH)}>
              Phần khác của web (nâng cao)
            </Link>
          )}
          <ViewOnWeb path={activePage.path} />
        </div>
      </div>

      <datalist id={TAG_DATALIST_ID}>
        {momentTags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>

      {loadError && <div className="form-error" style={{ marginBottom: 14 }}>{loadError}</div>}
      {saveError && <div className="form-error" style={{ marginBottom: 14 }}>{saveError}</div>}
      {savedNotice && <div className="program-ok" style={{ marginBottom: 14 }}>{savedNotice}</div>}

      {isLoadingContent || !draftContent || !cleanDraft ? (
        !loadError && <LoadingState />
      ) : (
        <>
          {focusItem ? null : isNarrow ? (
            <select
              className="select website-page-select"
              aria-label="Chọn trang website"
              value={activePage.id}
              onChange={(e) => openPage(e.target.value)}
            >
              {SITE_PAGES.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.label}
                  {page.sections.some((s) => dirtyKeys.has(s.key)) && ' •'}
                </option>
              ))}
            </select>
          ) : (
            <div className="website-tabs segmented">
              {SITE_PAGES.map((page) => (
                <button
                  type="button"
                  key={page.id}
                  className={page.id === activePage.id ? 'active' : undefined}
                  onClick={() => openPage(page.id)}
                >
                  {page.label}
                  {page.sections.some((s) => dirtyKeys.has(s.key)) && ' •'}
                </button>
              ))}
            </div>
          )}

          <div className="website-lang" role="group" aria-label="Ngôn ngữ đang sửa">
            <span className="cell-muted">Đang sửa bản:</span>
            <div className="segmented">
              <button type="button" className={editLang === 'vi' ? 'active' : undefined} onClick={() => setEditLang('vi')}>
                Tiếng Việt
              </button>
              <button type="button" className={editLang === 'en' ? 'active' : undefined} onClick={() => setEditLang('en')}>
                English
              </button>
            </div>
            {editLang === 'en' && (
              <span className="cell-muted">Chỉ hiện ô chữ — ảnh, link và tuỳ chọn dùng chung cho cả hai ngôn ngữ.</span>
            )}
          </div>

          <div className="website-workspace">
            <div className="website-editors">
              {activePage.sections.map((section) => {
                const dedicated = editLang === 'vi' ? DEDICATED_SCREENS[section.key] : undefined;
                if (dedicated) {
                  return (
                    <div key={section.key} className="card website-linkcard">
                      <div>
                        <strong>{section.label}</strong>
                        <p className="website-hint">Mục này sửa ở màn hình «{dedicated.name}»</p>
                      </div>
                      <Link to={dedicated.to} className="btn btn-outline" onClick={(event) => guardLeave(event, dedicated.to)}>
                        Mở màn hình sửa →
                      </Link>
                    </div>
                  );
                }
                return (
                <SectionEditor
                  key={section.key}
                  section={section}
                  lang={editLang}
                  value={draftContent[section.key]}
                  isDirty={dirtyKeys.has(section.key)}
                  onChange={(value) => handleSectionChange(section.key, value)}
                  onOpenMomentsPicker={openMomentsPicker}
                />
                );
              })}
            </div>
            <PreviewFrame path={activePage.path} lang={editLang} content={cleanDraft} />
          </div>
          <SaveBar dirtyCount={dirtyKeys.size} isSaving={isSaving} onSave={saveChanges} onDiscard={handleDiscard} />
        </>
      )}

      <Modal
        size="lg"
        isOpen={pickerCallback !== null}
        title="Chọn ảnh từ mục Ảnh"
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
            <div className="cell-muted">Chưa có ảnh phù hợp trong mục Ảnh.</div>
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
                  <span>{m.caption || m.programTitle || m.album || 'Ảnh'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default WebsiteScreen;
