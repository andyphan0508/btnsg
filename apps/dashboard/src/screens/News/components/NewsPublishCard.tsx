import { FiEye, FiShare2 } from 'react-icons/fi';
import { sameTag } from '@btnsg/shared';
import { parseTags } from '../../../api/momentsApi';
import type { PostCategory } from '../../../api/newsApi';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import FormError from '../../../components/FormError';

/** Các trường chữ của bài viết (nội dung, ảnh, bìa để riêng). */
export type PostFields = {
  title: string;
  date: string;
  published: boolean;
  description: string;
  category: PostCategory;
  scripture: string;
  tagsText: string;
};

type NewsPublishCardProps = {
  fields: PostFields;
  onChange: (patch: Partial<PostFields>) => void;
  tagSuggestions: string[];
  /** Nhận xét khi Trưởng ban trả lại. */
  reviewNote: string;
  pending: boolean;
  error: string | null;
  progress: string;
  onPreview: () => void;
  onShare: () => void;
};

/** Khối "Xuất bản" ở cột phải: trạng thái, chuyên mục, câu Kinh Thánh, tag, ngày đăng. */
const NewsPublishCard = ({ fields, onChange, tagSuggestions, reviewNote, pending, error, progress, onPreview, onShare }: NewsPublishCardProps) => {
  const { published, category, scripture, tagsText, date } = fields;
  const activeTags = parseTags(tagsText);
  const toggleTag = (tag: string) => {
    const has = activeTags.some((t) => sameTag(t, tag));
    onChange({ tagsText: (has ? activeTags.filter((t) => !sameTag(t, tag)) : [...activeTags, tag]).join(', ') });
  };

  return (
    <Card title="Xuất bản">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {reviewNote && !pending && (
          <div className="form-error" role="status">
            <strong>Bị trả lại:</strong> {reviewNote}
          </div>
        )}
        {pending && (
          <p className="website-hint" style={{ margin: 0 }}>
            Bản sửa này đang chờ Trưởng ban duyệt — vẫn sửa và gửi lại được.
          </p>
        )}
        <Field label="Trạng thái" style={{ margin: 0 }}>
          <div className="segmented" style={{ width: '100%' }}>
            <button type="button" style={{ flex: 1 }} className={published ? 'active' : undefined} onClick={() => onChange({ published: true })}>
              Công khai
            </button>
            <button type="button" style={{ flex: 1 }} className={!published ? 'active' : undefined} onClick={() => onChange({ published: false })}>
              Bản nháp
            </button>
          </div>
          <p className="website-hint" style={{ marginTop: 6 }}>
            {published ? 'Công khai: bài hiện trên website ngay sau khi lưu.' : 'Bản nháp: chỉ lưu lại, chưa hiện trên website.'}
          </p>
        </Field>

        <Field label="Chuyên mục" style={{ margin: 0 }}>
          <select className="input" value={category} onChange={(e) => onChange({ category: e.target.value as PostCategory })}>
            <option value="tin-tuc">Tin tức</option>
            <option value="tinh-nguyen">Tĩnh nguyện</option>
          </select>
        </Field>

        {category === 'tinh-nguyen' && (
          <Field label="Câu Kinh Thánh" style={{ margin: 0 }}>
            <input className="input" value={scripture} placeholder="VD: Thi Thiên 23:1-3" onChange={(e) => onChange({ scripture: e.target.value })} />
          </Field>
        )}

        <Field label="Thẻ (tag), cách nhau bằng dấu phẩy" style={{ margin: 0 }}>
          <input
            className="input"
            list="news-tag-suggestions"
            value={tagsText}
            placeholder="VD: Trại hè, Thờ phượng"
            onChange={(e) => onChange({ tagsText: e.target.value })}
          />
          <datalist id="news-tag-suggestions">
            {tagSuggestions.map((tag) => (
              <option key={tag} value={[...activeTags, tag].join(', ')} label={tag} />
            ))}
          </datalist>
          {tagSuggestions.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {tagSuggestions.slice(0, 12).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`btn btn-sm ${activeTags.some((t) => sameTag(t, tag)) ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => toggleTag(tag)}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field label="Ngày đăng" style={{ margin: 0 }}>
          <input className="input" type="date" value={date} onChange={(e) => onChange({ date: e.target.value })} />
        </Field>

        <FormError message={error} />
        {progress && <div className="cell-muted">{progress}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={onPreview}>
            <FiEye /> Xem trước
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={onShare}>
            <FiShare2 /> Facebook
          </button>
        </div>
      </div>
    </Card>
  );
};

export default NewsPublishCard;
