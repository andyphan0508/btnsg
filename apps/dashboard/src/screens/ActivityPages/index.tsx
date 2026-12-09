import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { activitySlugs, mergeSiteContent, type SiteRecord } from '@btnsg/shared';
import { siteContentApi } from '../../api/siteContentApi';
import { momentsApi } from '../../api/momentsApi';
import { useAuth } from '../../auth/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import SaveBar from '../../components/SaveBar';
import SubNav, { ACTIVITY_SUBNAV } from '../../components/SubNav';
import { TagDatalist } from '../../components/FieldInput';
import PageHeader from '../../components/PageHeader';
import FormError from '../../components/FormError';
import { sameValue } from '../../utils/format';
import { normalize } from './activityModel';
import ActivityList, { ActivityEmpty } from './components/ActivityList';
import {
  ActivityDetailSection,
  ActivityHead,
  ActivityInfoSection,
  ActivityPostsSection,
  ActivityPrayerSection,
  ActivitySavedNotice,
} from './components/ActivityEditor';

const ActivityPagesScreen = () => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();
  const navigate = useNavigate();
  const { slug: slugParam } = useParams();

  const [items, setItems] = useState<SiteRecord[]>([]);
  const [draft, setDraft] = useState<SiteRecord | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const savedSlugs = useMemo(() => activitySlugs(items), [items]);
  const foundIdx = slugParam ? savedSlugs.indexOf(slugParam) : -1;
  const idx = items.length === 0 ? -1 : foundIdx >= 0 ? foundIdx : 0;
  const saved = idx >= 0 ? items[idx] : null;

  const fetchAll = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const merged = mergeSiteContent(await siteContentApi.getAll());
      setItems(((merged.schedule as SiteRecord[]) ?? []).map((x) => ({ ...x })));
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
        .then((ms) => setTags([...new Set(ms.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b, 'vi'))))
        .catch(() => {});
    }
  }, []);

  // Đổi hoạt động (hoặc dữ liệu đã lưu đổi) → nạp lại bản nháp.
  useEffect(() => {
    setDraft(saved ? { ...saved } : null);
    setJustSaved(null);
  }, [idx, saved]);

  const isDirty = useMemo(() => !!saved && !!draft && !sameValue(normalize(draft), normalize(saved)), [saved, draft]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const setField = (key: string, value: unknown) => setDraft((p) => (p ? { ...p, [key]: value } : p));

  // Đường dẫn công khai tính trên cả danh sách (bản nháp thay đúng vị trí).
  const draftSlug = useMemo(() => {
    if (!draft || idx < 0) return '';
    const list = [...items];
    list[idx] = draft;
    return activitySlugs(list)[idx];
  }, [items, draft, idx]);

  const select = async (target: string) => {
    if (target === savedSlugs[idx]) return;
    if (isDirty) {
      const ok = await confirm({
        title: 'Chuyển hoạt động',
        message: 'Trang hoạt động này có thay đổi chưa lưu. Bỏ thay đổi và chuyển sang hoạt động khác?',
        confirmLabel: 'Bỏ thay đổi',
        danger: true,
      });
      if (!ok) return;
    }
    navigate(`/trang-hoat-dong/${target}`);
  };

  const handleSave = async () => {
    if (!draft || idx < 0) return;
    try {
      setIsSaving(true);
      const nextItems = items.map((it, i) => (i === idx ? normalize(draft) : it));
      await siteContentApi.save({ schedule: nextItems }, profile?.fullName ?? '');
      const newSlug = activitySlugs(nextItems)[idx];
      setItems(nextItems);
      setJustSaved(newSlug);
      notify('Đã lưu trang hoạt động lên website!');
      if (newSlug !== slugParam) navigate(`/trang-hoat-dong/${newSlug}`, { replace: true });
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: 'Hủy thay đổi',
      message: 'Bỏ toàn bộ nội dung chưa lưu của trang hoạt động này?',
      confirmLabel: 'Bỏ thay đổi',
      danger: true,
    });
    if (ok && saved) setDraft({ ...saved });
  };

  const publicPath = `/sinh-hoat/${draftSlug}`;
  const savedPath = `/sinh-hoat/${savedSlugs[idx] ?? ''}`;

  return (
    <div>
      <PageHeader
        title="Sinh hoạt"
        subtitle="Bước 2: trang riêng của từng hoạt động — giới thiệu, nan đề cầu nguyện, bài đăng và album ảnh. Chọn hoạt động bên trái để soạn."
      />

      <SubNav items={ACTIVITY_SUBNAV} />

      <TagDatalist tags={tags} />

      <FormError message={loadError} style={{ marginBottom: 14 }} />

      {isLoading ? (
        !loadError && <LoadingState label="Đang tải các hoạt động…" />
      ) : items.length === 0 ? (
        <ActivityEmpty />
      ) : (
        <div className="apg-layout">
          <ActivityList items={items} slugs={savedSlugs} activeIdx={idx} onSelect={select} />

          {draft && saved && (
            <div className="apg-editor">
              <ActivityHead saved={saved} savedPath={savedPath} />
              {justSaved && !isDirty && <ActivitySavedNotice slug={justSaved} />}
              <ActivityInfoSection draft={draft} onField={setField} publicPath={publicPath} />
              <ActivityDetailSection draft={draft} onField={setField} />
              <ActivityPrayerSection draft={draft} onField={setField} />
              <ActivityPostsSection draft={draft} onField={setField} />
              <SaveBar dirtyCount={isDirty ? 1 : 0} isSaving={isSaving} onSave={handleSave} onDiscard={handleDiscard} saveLabel="Lưu trang hoạt động" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ActivityPagesScreen;
