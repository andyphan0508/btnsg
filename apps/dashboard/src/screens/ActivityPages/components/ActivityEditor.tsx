import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FiExternalLink } from 'react-icons/fi';
import type { SiteRecord } from '@btnsg/shared';
import { LANDING_URL } from '../../../api/siteContentApi';
import { uploadSiteImage } from '../../../lib/images';
import { isSupabaseConfigured } from '../../../lib/supabase';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import FieldInput from '../../../components/FieldInput';
import RichTextEditor from '../../../components/RichTextEditor';
import { spec, str, whenOf } from '../activityModel';

type SetField = (key: string, value: unknown) => void;
type Editable = { draft: SiteRecord; onField: SetField };

/** Ô nhập theo đặc tả trường `schedule` trong SITE_SECTIONS. */
const SpecField = ({ name, draft, onField }: Editable & { name: string }) => {
  const s = spec(name);
  return s ? <FieldInput field={s} value={draft[name]} onChange={(v) => onField(name, v)} /> : null;
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="card">
    <h3 className="apg-title">{title}</h3>
    {children}
  </section>
);

export const ActivityHead = ({ saved, savedPath }: { saved: SiteRecord; savedPath: string }) => (
  <Card className="apg-head">
    <div>
      <h3>{str(saved.what) || '(Chưa đặt tên)'}</h3>
      <div className="cell-muted">
        {whenOf(saved)} · <Link to="/trinh-dieu-chinh/sinh-hoat">Sửa thẻ</Link>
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
  </Card>
);

export const ActivitySavedNotice = ({ slug }: { slug: string }) => (
  <div className="apg-notice">
    Đã lưu.{' '}
    {LANDING_URL && (
      <a href={`${LANDING_URL}/sinh-hoat/${slug}`} target="_blank" rel="noopener noreferrer">
        Xem trên web ↗
      </a>
    )}
  </div>
);

export const ActivityInfoSection = ({ draft, onField, publicPath }: Editable & { publicPath: string }) => (
  <Section title="Thông tin">
    <div className="apg-grid">
      <Field label="Đường dẫn trang" wide style={{ margin: 0 }}>
        <input
          className="input"
          value={str(draft.slug)}
          placeholder="Để trống = tự tạo từ tên hoạt động"
          onChange={(e) => onField('slug', e.target.value)}
        />
        <span className="cell-muted" style={{ fontSize: 12 }}>
          Trang riêng: <code>{publicPath}</code>
        </span>
      </Field>
      <SpecField name="place" draft={draft} onField={onField} />
      <SpecField name="leader" draft={draft} onField={onField} />
    </div>
  </Section>
);

const uploadImages = isSupabaseConfigured
  ? async (files: FileList | File[]) =>
      Promise.all(Array.from(files).map(async (file) => ({ name: file.name, url: await uploadSiteImage(file) })))
  : undefined;

export const ActivityDetailSection = ({ draft, onField }: Editable) => (
  <Section title="Giới thiệu chi tiết">
    <RichTextEditor
      value={str(draft.detail)}
      onChange={(html) => onField('detail', html)}
      minHeight={360}
      placeholder="Nội dung dài hiển thị trên trang riêng của hoạt động…"
      onUploadImages={uploadImages}
    />
  </Section>
);

export const ActivityPrayerSection = ({ draft, onField }: Editable) => (
  <Section title="Nan đề cầu nguyện">
    <div className="apg-stack">
      <SpecField name="prayerQuote" draft={draft} onField={onField} />
      <SpecField name="prayerQuoteRef" draft={draft} onField={onField} />
      <div className="apg-two">
        <SpecField name="prayerTeam" draft={draft} onField={onField} />
        <SpecField name="prayerMembers" draft={draft} onField={onField} />
      </div>
    </div>
  </Section>
);

export const ActivityPostsSection = ({ draft, onField }: Editable) => (
  <Section title="Bài đăng & album ảnh">
    <p className="cell-muted" style={{ fontSize: 13, margin: '0 0 10px' }}>
      Gắn tag này cho bài viết (mục Tin tức) hoặc ảnh (mục Ảnh) để chúng tự hiện trên trang hoạt động.
    </p>
    <div className="apg-two">
      <SpecField name="postTag" draft={draft} onField={onField} />
      <SpecField name="galleryTags" draft={draft} onField={onField} />
    </div>
    <div className="apg-links">
      <Link to="/dang-bai" className="btn btn-outline btn-sm">Đăng bài mới</Link>
      <Link to="/khoanh-khac" className="btn btn-outline btn-sm">Mở mục Ảnh</Link>
    </div>
  </Section>
);
