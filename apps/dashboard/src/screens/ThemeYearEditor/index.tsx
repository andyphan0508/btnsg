import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { mergeSiteContent, type SiteRecord } from '@btnsg/shared';
import { LANDING_URL, siteContentApi } from '../../api/siteContentApi';
import { useAuth } from '../../auth/AuthContext';
import { uploadSiteImage } from '../../lib/images';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import SaveBar from '../../components/SaveBar';
import PageHeader from '../../components/PageHeader';
import FormError from '../../components/FormError';
import ViewOnWeb from '../../components/ViewOnWeb';
import { sameValue } from '../../utils/format';
import { ThemeSongCard, ThemeVerseCard } from './components/ThemeCards';
import ThemePreview from './components/ThemePreview';

const ThemeYearEditorScreen = () => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();

  const [savedTheme, setSavedTheme] = useState<SiteRecord | null>(null);
  const [draft, setDraft] = useState<SiteRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isUploadingSheet, setIsUploadingSheet] = useState<boolean>(false);

  const isDirty = useMemo(() => {
    if (!savedTheme || !draft) return false;
    return !sameValue(mergeSiteContent({ themeYear: draft }).themeYear, savedTheme);
  }, [savedTheme, draft]);

  const fetchTheme = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const merged = mergeSiteContent(await siteContentApi.getAll());
      const themeRecord = (merged.themeYear as SiteRecord) ?? {};
      setSavedTheme(themeRecord);
      setDraft({ ...themeRecord });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTheme();
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const setField = (key: string, value: string) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleUploadSheet = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setIsUploadingSheet(true);
      const url = await uploadSiteImage(file);
      setField('songSheetUrl', url);
      notify('Đã tải ảnh sheet bài hát lên — bấm "Lưu thay đổi" để đăng lên web.');
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setIsUploadingSheet(false);
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    try {
      setIsSaving(true);
      const normalized = mergeSiteContent({ themeYear: draft }).themeYear as SiteRecord;
      await siteContentApi.save({ themeYear: normalized }, profile?.fullName ?? '');
      setSavedTheme(normalized);
      setDraft({ ...normalized });
      notify('Đã lưu Chủ đề năm & Bài hát khẩu hiệu lên website!');
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: 'Hủy thay đổi',
      message: 'Bỏ toàn bộ nội dung Chủ đề năm chưa lưu?',
      confirmLabel: 'Bỏ thay đổi',
      danger: true,
    });
    if (ok && savedTheme) setDraft({ ...savedTheme });
  };

  return (
    <div>
      <PageHeader
        title="Chủ đề năm"
        subtitle="Tên chủ đề, câu Kinh Thánh, lời và bản nhạc bài hát khẩu hiệu — hiện ở trang Chủ đề năm trên web."
        actions={<div className="cell-actions">{LANDING_URL && <ViewOnWeb path="/chu-de" />}</div>}
      />

      <FormError message={loadError} style={{ marginBottom: 14 }} />

      {isLoading || !draft ? (
        !loadError && <LoadingState label="Đang tải Chủ đề năm…" />
      ) : (
        <div className="theme-editor-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <ThemeVerseCard draft={draft} onField={setField} />
            <ThemeSongCard
              draft={draft}
              onField={setField}
              canUpload={isSupabaseConfigured}
              uploading={isUploadingSheet}
              onUploadSheet={handleUploadSheet}
            />
          </div>
          <ThemePreview draft={draft} />
        </div>
      )}
      {draft && <SaveBar dirtyCount={isDirty ? 1 : 0} isSaving={isSaving} onSave={handleSave} onDiscard={handleDiscard} saveLabel="Lưu thay đổi" />}
    </div>
  );
};

export default ThemeYearEditorScreen;
