import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiExternalLink } from 'react-icons/fi';
import { activitySlugs, mergeSiteContent, SITE_SECTIONS, type SiteRecord } from '@btnsg/shared';
import { LANDING_URL, siteContentApi } from '../../api/siteContentApi';
import { momentsApi } from '../../api/momentsApi';
import { useAuth } from '../../auth/AuthContext';
import { uploadSiteImage } from '../../lib/images';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import RichTextEditor from '../../components/RichTextEditor';
import SaveBar from '../../components/SaveBar';
import SubNav, { ACTIVITY_SUBNAV } from '../../components/SubNav';
import FieldInput, { TAG_DATALIST_ID } from '../Website/components/FieldInput';
import { sameValue } from '../../utils/format';

const SPECS = SITE_SECTIONS.find((sec) => sec.key === 'schedule')?.fields ?? [];
const spec = (name: string) => SPECS.find((f) => f.name === name);
const LINES = ['prayerTeam', 'prayerMembers', 'galleryTags'];

const has = (v: unknown) => (Array.isArray(v) ? v.some((x) => String(x).trim()) : String(v ?? '').trim() !== '');
const str = (v: unknown) => String(v ?? '');

/** Gọn ô "mỗi dòng một mục" (bỏ dòng trống) — chỉ đụng các trường trang riêng. */
const normalize = (rec: SiteRecord): SiteRecord => {
  const next = { ...rec };
  for (const k of LINES) {
    if (Array.isArray(next[k])) next[k] = (next[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean);
  }
  return next;
};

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

  const renderField = (name: string) => {
    const s = spec(name);
    return s && draft ? <FieldInput key={name} field={s} value={draft[name]} onChange={(v) => setField(name, v)} /> : null;
  };

  const publicPath = `/sinh-hoat/${draftSlug}`;
  const savedPath = `/sinh-hoat/${savedSlugs[idx] ?? ''}`;

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Sinh hoạt</h2>
          <p className="page-sub">
            Bước 2: trang riêng của từng hoạt động — giới thiệu, nan đề cầu nguyện, bài đăng và album ảnh. Chọn hoạt động bên
            trái để soạn.
          </p>
        </div>
      </div>

      <SubNav items={ACTIVITY_SUBNAV} />

      <datalist id={TAG_DATALIST_ID}>
        {tags.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      {loadError && <div className="form-error" style={{ marginBottom: 14 }}>{loadError}</div>}

      {isLoading ? (
        !loadError && <LoadingState label="Đang tải các hoạt động…" />
      ) : items.length === 0 ? (
        <div className="card">
          <p className="cell-muted">
            Chưa có hoạt động nào. Thêm thẻ ở tab <Link to="/trinh-dieu-chinh/sinh-hoat">Thẻ sinh hoạt</Link> trước.
          </p>
        </div>
      ) : (
        <div className="apg-layout">
          <aside className="apg-list card">
            <div className="apg-list-items">
              {items.map((it, i) => {
                const chips = [
                  has(it.detail) && 'Có giới thiệu',
                  (has(it.prayerTeam) || has(it.prayerMembers) || has(it.prayerQuote)) && 'Có nan đề',
                  has(it.postTag) && 'Có bài đăng',
                  has(it.galleryTags) && 'Có album',
                ].filter(Boolean) as string[];
                return (
                  <button
                    key={savedSlugs[i]}
                    type="button"
                    className={`apg-item${i === idx ? ' active' : ''}`}
                    onClick={() => select(savedSlugs[i])}
                  >
                    <strong>{str(it.what) || '(Chưa đặt tên)'}</strong>
                    <span className="cell-muted">{[str(it.day), str(it.time)].filter(Boolean).join(' · ')}</span>
                    {chips.length > 0 && (
                      <span className="apg-chips">
                        {chips.map((c) => (
                          <span key={c} className="badge badge-brand">{c}</span>
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="cell-muted apg-note">
              Thêm / xoá / đổi tên hoạt động ở tab <Link to="/trinh-dieu-chinh/sinh-hoat">Thẻ sinh hoạt</Link>.
            </p>
          </aside>

          {draft && saved && (
            <div className="apg-editor">
              <div className="card apg-head">
                <div>
                  <h3>{str(saved.what) || '(Chưa đặt tên)'}</h3>
                  <div className="cell-muted">
                    {[str(saved.day), str(saved.time)].filter(Boolean).join(' · ')} ·{' '}
                    <Link to="/trinh-dieu-chinh/sinh-hoat">Sửa thẻ</Link>
                  </div>
                  <div className="apg-url">
                    <code>{savedPath}</code>
                  </div>
                </div>
                {LANDING_URL && (
                  <a href={`${LANDING_URL}${savedPath}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                    <FiExternalLink /> Xem trên web ↗
                  </a>
                )}
              </div>

              {justSaved && !isDirty && (
                <div className="apg-notice">
                  Đã lưu.{' '}
                  {LANDING_URL && (
                    <a href={`${LANDING_URL}/sinh-hoat/${justSaved}`} target="_blank" rel="noopener noreferrer">
                      Xem trên web ↗
                    </a>
                  )}
                </div>
              )}

              <section className="card">
                <h3 className="apg-title">Thông tin</h3>
                <div className="apg-grid">
                  <div className="field span-2" style={{ margin: 0 }}>
                    <label className="field-label">Đường dẫn trang</label>
                    <input
                      className="input"
                      value={str(draft.slug)}
                      placeholder="Để trống = tự tạo từ tên hoạt động"
                      onChange={(e) => setField('slug', e.target.value)}
                    />
                    <span className="cell-muted" style={{ fontSize: 12 }}>
                      Trang riêng: <code>{publicPath}</code>
                    </span>
                  </div>
                  {renderField('place')}
                  {renderField('leader')}
                </div>
              </section>

              <section className="card">
                <h3 className="apg-title">Giới thiệu chi tiết</h3>
                <RichTextEditor
                  value={str(draft.detail)}
                  onChange={(html) => setField('detail', html)}
                  minHeight={360}
                  placeholder="Nội dung dài hiển thị trên trang riêng của hoạt động…"
                  onUploadImages={
                    isSupabaseConfigured
                      ? async (files) =>
                          Promise.all(Array.from(files).map(async (file) => ({ name: file.name, url: await uploadSiteImage(file) })))
                      : undefined
                  }
                />
              </section>

              <section className="card">
                <h3 className="apg-title">Nan đề cầu nguyện</h3>
                <div className="apg-stack">
                  {renderField('prayerQuote')}
                  {renderField('prayerQuoteRef')}
                  <div className="apg-two">
                    {renderField('prayerTeam')}
                    {renderField('prayerMembers')}
                  </div>
                </div>
              </section>

              <section className="card">
                <h3 className="apg-title">Bài đăng &amp; album ảnh</h3>
                <p className="cell-muted" style={{ fontSize: 13, margin: '0 0 10px' }}>
                  Gắn tag này cho bài viết (mục Tin tức) hoặc ảnh (mục Ảnh) để chúng tự hiện trên trang hoạt động.
                </p>
                <div className="apg-two">
                  {renderField('postTag')}
                  {renderField('galleryTags')}
                </div>
                <div className="apg-links">
                  <Link to="/dang-bai" className="btn btn-outline btn-sm">Đăng bài mới</Link>
                  <Link to="/khoanh-khac" className="btn btn-outline btn-sm">Mở mục Ảnh</Link>
                </div>
              </section>

              <SaveBar dirtyCount={isDirty ? 1 : 0} isSaving={isSaving} onSave={handleSave} onDiscard={handleDiscard} saveLabel="Lưu trang hoạt động" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ActivityPagesScreen;
