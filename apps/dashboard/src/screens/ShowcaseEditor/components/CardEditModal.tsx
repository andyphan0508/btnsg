import { useEffect, useRef, useState } from 'react';
import { FiCrop, FiImage, FiTrash2, FiUploadCloud, FiX } from 'react-icons/fi';
import { activitySlugs, SITE_ICON_OPTIONS, SITE_SECTIONS, SITE_LINK_OPTIONS, SITE_TONE_OPTIONS, toSiteImageUrl, type SiteRecord } from '@btnsg/shared';
import { LANDING_URL } from '../../../api/siteContentApi';
import { uploadSiteImage } from '../../../lib/images';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { useDialog } from '../../../ui/DialogProvider';
import ImageCropModal from '../../../ui/ImageCropModal';
import Modal from '../../../ui/Modal';
import RichTextEditor from '../../../ui/RichTextEditor';
import FieldInput, { TAG_DATALIST_ID } from '../../Website/components/FieldInput';

const EXTRA_SPECS = SITE_SECTIONS.find((sec) => sec.key === 'schedule')?.fields ?? [];
const extraSpec = (name: string) => EXTRA_SPECS.find((f) => f.name === name);
const EXTRA_LINES = ['prayerTeam', 'prayerMembers', 'galleryTags'];
const EXTRA_NAMES = ['prayerQuote', 'prayerQuoteRef', ...EXTRA_LINES, 'postTag'];
const hasValue = (v: unknown) => (Array.isArray(v) ? v.some((x) => String(x).trim()) : String(v ?? '').trim() !== '');

export type ShowcaseItemMode = 'ministry' | 'schedule';

type CardEditModalProps = {
  isOpen: boolean;
  mode: ShowcaseItemMode;
  item: SiteRecord | null;
  isNew: boolean;
  previewImageUrl: string;
  allTags: string[];
  /** Toàn bộ danh sách buổi sinh hoạt + vị trí đang sửa (null = thêm mới) — để tính đường dẫn trang. */
  scheduleItems?: SiteRecord[];
  itemIndex?: number | null;
  onClose: () => void;
  onSave: (nextItem: SiteRecord) => void;
  onDelete?: () => Promise<void>;
  onOpenMomentsPicker: (onPicked: (url: string) => void) => void;
};

const CardEditModal = ({
  isOpen,
  mode,
  item,
  isNew,
  previewImageUrl,
  allTags,
  scheduleItems = [],
  itemIndex = null,
  onClose,
  onSave,
  onDelete,
  onOpenMomentsPicker,
}: CardEditModalProps) => {
  const { notify } = useDialog();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<SiteRecord>({});
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [cropState, setCropState] = useState<{ src: string; fileName: string; isBlob: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen || !item) return;
    setDraft({ ...item });
    setError(null);
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const titleField = mode === 'ministry' ? 'title' : 'what';
  // Đường dẫn công khai: tính trên cả danh sách (bản nháp thay vào đúng vị trí) để trùng tên hiện hậu tố -2.
  const slugList = [...scheduleItems];
  if (itemIndex === null) slugList.push(draft);
  else slugList[itemIndex] = draft;
  const pageSlug = mode === 'schedule' ? activitySlugs(slugList)[itemIndex ?? slugList.length - 1] : '';
  const resolvedPreview = toSiteImageUrl(draft.image, 1400) || previewImageUrl;

  const setField = (key: string, value: unknown) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const openCropFromFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const objectUrl = URL.createObjectURL(file);
    setCropState({ src: objectUrl, fileName: file.name, isBlob: true });
  };

  const closeCropModal = () => {
    setCropState((prev) => {
      if (prev?.isBlob) URL.revokeObjectURL(prev.src);
      return null;
    });
  };

  const handleConfirmCrop = async (croppedFile: File) => {
    try {
      setUploading(true);
      setError(null);
      const url = await uploadSiteImage(croppedFile);
      setField('image', url);
      notify('Đã cắt & tải ảnh nền lên.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    if (!String(draft[titleField] ?? '').trim()) {
      setError(mode === 'ministry' ? 'Vui lòng nhập tên mảng mục vụ.' : 'Vui lòng nhập tên hoạt động.');
      return;
    }
    const next = { ...draft };
    if (mode === 'schedule') {
      // Ô "mỗi dòng một mục" giữ dòng trống khi gõ → gọn lại (vẫn là mảng) lúc lưu.
      for (const k of EXTRA_LINES) {
        if (Array.isArray(next[k])) next[k] = (next[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean);
      }
    }
    onSave(next);
    onClose();
  };

  return (
    <Modal
      size="lg"
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === 'ministry'
          ? isNew
            ? 'Thêm mảng mục vụ'
            : 'Chỉnh sửa mảng mục vụ'
          : isNew
            ? 'Thêm buổi sinh hoạt mới'
            : 'Chỉnh sửa thẻ nhịp sinh hoạt'
      }
      footer={
        <>
          {!isNew && onDelete && (
            <button type="button" className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={onDelete}>
              <FiTrash2 /> Xóa mục này
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary" disabled={uploading} onClick={handleSave}>
            {isNew ? 'Thêm vào danh sách' : 'Áp dụng thay đổi'}
          </button>
        </>
      }
    >
      <div className="moment-modal-grid">
        {/* Cột trái: Ảnh nền xem trước + thay ảnh */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="showcase-modal-preview">
            {resolvedPreview ? (
              <img src={resolvedPreview} alt="" />
            ) : (
              <div className="showcase-modal-empty">
                <FiImage size={28} />
                <span>Chưa có ảnh nền riêng (trang web sẽ tự lấy ảnh thư viện)</span>
              </div>
            )}
            <div className="showcase-modal-scrim">
              <span className="badge badge-brand">
                {mode === 'ministry' ? String(draft.kind || 'Mục vụ') : `${String(draft.day || 'Chúa Nhật')} · ${String(draft.time || '')}`}
              </span>
              <strong>{String(draft[titleField] || '(Chưa nhập tiêu đề)')}</strong>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            hidden
            onChange={(e) => {
              openCropFromFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isSupabaseConfigured && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <FiUploadCloud /> {uploading ? 'Đang tải…' : 'Tải ảnh & Crop'}
              </button>
            )}
            {resolvedPreview && isSupabaseConfigured && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={uploading}
                onClick={() =>
                  setCropState({ src: resolvedPreview, fileName: 'card-cropped.webp', isBlob: false })
                }
              >
                <FiCrop /> Crop lại ảnh
              </button>
            )}
            {isSupabaseConfigured && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onOpenMomentsPicker((url) => setField('image', url))}
              >
                <FiImage /> Chọn từ Khoảnh khắc
              </button>
            )}
            {Boolean(draft.image) && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setField('image', '')}>
                <FiX /> Gỡ ảnh riêng
              </button>
            )}
          </div>

          <div className="field" style={{ margin: 0 }}>
            <label className="field-label">Hoặc dán link ảnh (https://… / Google Drive)</label>
            <input
              className="input"
              value={String(draft.image ?? '')}
              placeholder="https://..."
              onChange={(e) => setField('image', e.target.value)}
            />
          </div>
        </div>

        {/* Cột phải: Nội dung, biểu tượng, tag */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'ministry' ? (
            <>
              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Nhóm mục vụ</label>
                  <input
                    className="input"
                    value={String(draft.kind ?? '')}
                    placeholder="VD: Thuộc linh, Sứ mệnh"
                    onChange={(e) => setField('kind', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Biểu tượng (Icon)</label>
                  <select className="select" value={String(draft.icon ?? 'flame')} onChange={(e) => setField('icon', e.target.value)}>
                    {SITE_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Tên mục vụ *</label>
                <input
                  className="input"
                  value={String(draft.title ?? '')}
                  placeholder="VD: Bồi linh"
                  onChange={(e) => setField('title', e.target.value)}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Mô tả chi tiết</label>
                <textarea
                  className="textarea"
                  rows={4}
                  value={String(draft.desc ?? '')}
                  placeholder="Mô tả ý nghĩa và hoạt động của mảng mục vụ này…"
                  onChange={(e) => setField('desc', e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Ngày trong tuần</label>
                  <input
                    className="input"
                    value={String(draft.day ?? '')}
                    placeholder="VD: Chúa Nhật, Thứ Ba"
                    onChange={(e) => setField('day', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Giờ sinh hoạt</label>
                  <input
                    className="input"
                    value={String(draft.time ?? '')}
                    placeholder="VD: 14:30 hoặc Buổi tối"
                    onChange={(e) => setField('time', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Tên hoạt động *</label>
                <input
                  className="input"
                  value={String(draft.what ?? '')}
                  placeholder="VD: Nhóm thờ phượng Chúa"
                  onChange={(e) => setField('what', e.target.value)}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Mô tả / Ghi chú buổi nhóm</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={String(draft.note ?? '')}
                  placeholder="VD: Buổi nhóm chính trong tuần — dành cho mọi bạn trẻ."
                  onChange={(e) => setField('note', e.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Biểu tượng (Icon)</label>
                  <select className="select" value={String(draft.icon ?? 'church')} onChange={(e) => setField('icon', e.target.value)}>
                    {SITE_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Màu nhấn thẻ</label>
                  <select className="select" value={String(draft.tone ?? 'sun')} onChange={(e) => setField('tone', e.target.value)}>
                    {SITE_TONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Địa điểm</label>
                  <input
                    className="input"
                    value={String(draft.place ?? '')}
                    placeholder="VD: Hội thánh BTNSG, Quận 1"
                    onChange={(e) => setField('place', e.target.value)}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="field-label">Người phụ trách / liên hệ</label>
                  <input
                    className="input"
                    value={String(draft.leader ?? '')}
                    placeholder="VD: Anh Minh — 090…"
                    onChange={(e) => setField('leader', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Đường dẫn trang</label>
                <input
                  className="input"
                  value={String(draft.slug ?? '')}
                  placeholder="Để trống = tự tạo từ tên hoạt động"
                  onChange={(e) => setField('slug', e.target.value)}
                />
                <span className="cell-muted" style={{ fontSize: 12 }}>
                  Trang riêng: <code>/sinh-hoat/{pageSlug}</code>
                  {LANDING_URL && !isNew && (
                    <>
                      {' · '}
                      <a href={`${LANDING_URL}/sinh-hoat/${pageSlug}`} target="_blank" rel="noopener noreferrer">
                        Xem trang trên web ↗
                      </a>
                    </>
                  )}
                </span>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label className="field-label">Giới thiệu chi tiết</label>
                <RichTextEditor
                  value={String(draft.detail ?? '')}
                  onChange={(html) => setField('detail', html)}
                  minHeight={200}
                  placeholder="Nội dung dài hiển thị trên trang riêng của hoạt động…"
                  onUploadImages={
                    isSupabaseConfigured
                      ? async (files) =>
                          Promise.all(Array.from(files).map(async (file) => ({ name: file.name, url: await uploadSiteImage(file) })))
                      : undefined
                  }
                />
              </div>

              <label className="check-item" style={{ padding: 0 }}>
                <input type="checkbox" checked={Boolean(draft.main)} onChange={(e) => setField('main', e.target.checked)} />
                <span>Đánh dấu là buổi nhóm chính (hiện nhãn "Nhóm chính")</span>
              </label>
            </>
          )}

          <div className="field" style={{ margin: 0 }}>
            <label className="field-label">Trang liên quan (nút trên trang chi tiết)</label>
            <div className="form-grid">
              <select
                className="select"
                value={
                  SITE_LINK_OPTIONS.some((o) => o.value === String(draft.link ?? ''))
                    ? String(draft.link ?? '')
                    : '__custom__'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== '__custom__') setField('link', val);
                }}
              >
                {SITE_LINK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="__custom__">Đường dẫn tùy chỉnh…</option>
              </select>
              <input
                className="input"
                value={String(draft.link ?? '')}
                placeholder={mode === 'ministry' ? '/muc-vu' : '/sinh-hoat'}
                onChange={(e) => setField('link', e.target.value)}
              />
            </div>
            {mode === 'schedule' && (
              <span className="cell-muted" style={{ fontSize: 12 }}>Không bắt buộc. Thẻ trên web luôn mở trang riêng của hoạt động.</span>
            )}
          </div>

          <div className="field" style={{ margin: 0 }}>
            <label className="field-label">Hoặc tự động lấy ảnh Khoảnh khắc theo Tag</label>
            <input
              className="input"
              value={String(draft.tag ?? '')}
              placeholder="VD: Truyền giảng (ảnh mới nhất mang tag này sẽ làm nền)"
              onChange={(e) => setField('tag', e.target.value)}
            />
            {allTags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {allTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`btn btn-sm ${String(draft.tag ?? '').toLowerCase() === t.toLowerCase() ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setField('tag', String(draft.tag ?? '').toLowerCase() === t.toLowerCase() ? '' : t)}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            )}
          </div>

          {mode === 'schedule' && (
            <details className="field" style={{ margin: 0 }} open={EXTRA_NAMES.some((n) => hasValue(draft[n]))}>
              <summary className="field-label" style={{ cursor: 'pointer' }}>Nội dung thêm trên trang riêng</summary>
              <datalist id={TAG_DATALIST_ID}>
                {allTags.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
              {(['Nan đề', 'Bài đăng & album ảnh'] as const).map((group) => {
                const names = group === 'Nan đề' ? ['prayerQuote', 'prayerQuoteRef', 'prayerTeam', 'prayerMembers'] : ['postTag', 'galleryTags'];
                return (
                  <div key={group} style={{ marginTop: 12 }}>
                    <strong style={{ fontSize: 13 }}>{group}</strong>
                    {group !== 'Nan đề' && (
                      <div className="cell-muted" style={{ fontSize: 12 }}>
                        Gắn tag này cho bài viết (Đăng bài) hoặc ảnh (Khoảnh khắc) để chúng tự hiện trên trang hoạt động.
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginTop: 6 }}>
                      {names.map((n) => {
                        const spec = extraSpec(n);
                        return spec ? <FieldInput key={n} field={spec} value={draft[n]} onChange={(v) => setField(n, v)} /> : null;
                      })}
                    </div>
                  </div>
                );
              })}
            </details>
          )}

          {error && <div className="form-error">{error}</div>}
        </div>
      </div>

      <ImageCropModal
        isOpen={cropState !== null}
        imageSrc={cropState?.src ?? null}
        fileName={cropState?.fileName}
        onClose={closeCropModal}
        onConfirm={handleConfirmCrop}
      />
    </Modal>
  );
};

export default CardEditModal;
