import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { FiBookOpen, FiExternalLink, FiFileText, FiMusic, FiSave, FiUploadCloud, FiX } from 'react-icons/fi';
import { mergeSiteContent, toSiteImageUrl, type SiteRecord } from '@btnsg/shared';
import { LANDING_URL, siteContentApi } from '../../api/siteContentApi';
import { useAuth } from '../../auth/AuthContext';
import { uploadSiteImage } from '../../lib/images';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useDialog } from '../../ui/DialogProvider';
import LoadingState from '../../ui/LoadingState';

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const ThemeYearEditorScreen = () => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();
  const sheetFileInputRef = useRef<HTMLInputElement>(null);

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

  const sheetPreviewUrl = draft ? toSiteImageUrl(draft.songSheetUrl, 1200) : '';
  const sheetRaw = String(draft?.songSheetUrl ?? '').trim();

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Trình điều chỉnh</span>
          <h2>Chủ đề năm &amp; Bài hát khẩu hiệu</h2>
          <p className="page-sub">
            Cập nhật tên Chủ đề năm, Câu Kinh Thánh gốc, lời bài hát khẩu hiệu và bản sheet nhạc hiển thị khi bạn trẻ
            nhấn vào ở trang <code style={{ fontSize: '0.82rem' }}>/chu-de</code>.
          </p>
        </div>

        <div className="cell-actions">
          {LANDING_URL && (
            <a
              href={`${LANDING_URL}/chu-de`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              <FiExternalLink /> Xem trên web
            </a>
          )}
          <button type="button" className="btn btn-ghost" disabled={!isDirty || isSaving} onClick={handleDiscard}>
            Hủy thay đổi
          </button>
          <button type="button" className="btn btn-primary" disabled={!isDirty || isSaving} onClick={handleSave}>
            <FiSave /> {isSaving ? 'Đang lưu…' : isDirty ? 'Lưu thay đổi' : 'Đã lưu'}
          </button>
        </div>
      </div>

      <input
        ref={sheetFileInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        hidden
        onChange={handleUploadSheet}
      />

      {loadError && (
        <div className="form-error" style={{ marginBottom: 14 }}>
          {loadError}
        </div>
      )}

      {isLoading || !draft ? (
        !loadError && <LoadingState label="Đang tải Chủ đề năm…" />
      ) : (
        <div className="theme-editor-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="card-title">
                <FiBookOpen style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Chủ đề &amp; Câu Kinh Thánh năm
              </div>

              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Nhãn năm (VD: Chủ đề năm 2026)</label>
                  <input
                    className="input"
                    value={String(draft.eyebrow ?? '')}
                    onChange={(e) => setField('eyebrow', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Tên Chủ đề</label>
                  <input
                    className="input"
                    value={String(draft.title ?? '')}
                    onChange={(e) => setField('title', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ marginTop: 12 }}>
                <label className="field-label">Câu Kinh Thánh gốc (đầy đủ)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={String(draft.verse ?? '')}
                  onChange={(e) => setField('verse', e.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Địa chỉ Kinh Thánh (VD: II Ti-mô-thê 3:14-15)</label>
                  <input
                    className="input"
                    value={String(draft.ref ?? '')}
                    onChange={(e) => setField('ref', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Câu gốc rút gọn (khối Trang chủ)</label>
                  <input
                    className="input"
                    value={String(draft.excerpt ?? '')}
                    onChange={(e) => setField('excerpt', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="field-label">Đoạn giới thiệu / ghi chú cuối trang</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={String(draft.note ?? '')}
                  onChange={(e) => setField('note', e.target.value)}
                />
              </div>
            </div>

            <div className="card">
              <div className="card-title">
                <FiMusic style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Bài hát khẩu hiệu &amp; Sheet nhạc (Popup trên web)
              </div>

              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Tên bài hát khẩu hiệu</label>
                  <input
                    className="input"
                    value={String(draft.song ?? '')}
                    placeholder="VD: TC 271 — Ngài Dìu Dắt Tôi"
                    onChange={(e) => setField('song', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Nguồn / Tác giả</label>
                  <input
                    className="input"
                    value={String(draft.songAuthor ?? '')}
                    placeholder="VD: Thánh Ca 271"
                    onChange={(e) => setField('songAuthor', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ marginTop: 12 }}>
                <label className="field-label">Lời bài hát (hiện khi nhấn vào bài hát)</label>
                <textarea
                  className="textarea"
                  rows={7}
                  value={String(draft.songLyrics ?? '')}
                  placeholder={'1. Lời phiên khúc 1...\n\nĐK: Lời điệp khúc...'}
                  onChange={(e) => setField('songLyrics', e.target.value)}
                />
              </div>

              <div className="field" style={{ marginTop: 12 }}>
                <label className="field-label">Bản Sheet nhạc (Tải ảnh lên hoặc dán link ảnh / PDF / Google Drive)</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {isSupabaseConfigured && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isUploadingSheet}
                      onClick={() => sheetFileInputRef.current?.click()}
                    >
                      <FiUploadCloud /> {isUploadingSheet ? 'Đang tải sheet…' : 'Tải ảnh Sheet nhạc lên'}
                    </button>
                  )}
                  {sheetRaw && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setField('songSheetUrl', '')}>
                      <FiX /> Gỡ sheet
                    </button>
                  )}
                </div>
                <input
                  className="input"
                  value={sheetRaw}
                  placeholder="https://... (link ảnh PNG/JPG, PDF hoặc Google Drive file)"
                  onChange={(e) => setField('songSheetUrl', e.target.value)}
                />
              </div>

              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="field-label">Link nghe thử / YouTube (tùy chọn)</label>
                <input
                  className="input"
                  value={String(draft.songAudioUrl ?? '')}
                  placeholder="https://www.youtube.com/watch?v=... hoặc link MP3"
                  onChange={(e) => setField('songAudioUrl', e.target.value)}
                />
              </div>
            </div>
          </div>

          <aside className="card theme-preview-card">
            <div className="card-title">Xem trước trên Trang Chủ đề năm</div>
            <div className="theme-preview-box">
              <span className="badge badge-brand">{String(draft.eyebrow || 'Chủ đề năm')}</span>
              <h3 className="theme-preview-title">{String(draft.title || '(Chưa nhập chủ đề)')}</h3>
              <blockquote className="theme-preview-verse">
                “{String(draft.verse || '')}”
                <footer>— {String(draft.ref || '')}</footer>
              </blockquote>
              <div className="theme-preview-song-pill">
                <FiMusic size={14} />
                <span>
                  Bài hát: <strong>{String(draft.song || 'Chưa đặt')}</strong>
                </span>
              </div>
            </div>

            <div className="card-title" style={{ marginTop: 18 }}>
              <FiFileText style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Xem trước Sheet bài hát
            </div>
            {sheetPreviewUrl && !/\.pdf(\?|$|#)/i.test(sheetRaw) ? (
              <img src={sheetPreviewUrl} alt="Sheet nhạc" className="sheet-preview-box" />
            ) : sheetRaw ? (
              <div className="empty" style={{ padding: 18 }}>
                <strong>Đã gắn link Sheet</strong>
                <span style={{ wordBreak: 'break-all' }}>{sheetRaw}</span>
              </div>
            ) : (
              <div className="empty" style={{ padding: 18 }}>
                <strong>Chưa có sheet nhạc</strong>
                <span>Tải ảnh bản nhạc hoặc dán link PDF / Google Drive ở bên trái.</span>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

export default ThemeYearEditorScreen;
