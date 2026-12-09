import { useState } from 'react';
import { blankSiteItem, enKey, isTranslatable, translateVi, type SiteField, type SiteRecord, type SiteSection } from '@btnsg/shared';
import { useDialog } from '../../../components/DialogProvider';
import FieldInput from '../../../components/FieldInput';

export type EditLang = 'vi' | 'en';

type SectionEditorProps = {
  section: SiteSection;
  /** 'en' → chỉ hiện ô chữ, sửa bản tiếng Anh (`<ô>_en`); ảnh/link/tuỳ chọn dùng chung hai ngôn ngữ. */
  lang: EditLang;
  value: SiteRecord | SiteRecord[];
  isDirty: boolean;
  onChange: (value: SiteRecord | SiteRecord[]) => void;
  onOpenMomentsPicker?: (onPicked: (url: string) => void) => void;
};

type RecordFieldsProps = {
  section: SiteSection;
  lang: EditLang;
  record: SiteRecord;
  onChange: (record: SiteRecord) => void;
  onOpenMomentsPicker?: (onPicked: (url: string) => void) => void;
};

const plain = (value: unknown) =>
  (Array.isArray(value) ? value.join(' / ') : String(value ?? '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const shorten = (text: string) => (text.length > 140 ? `${text.slice(0, 140)}…` : text);

/** Ô tiếng Anh: sửa `<ô>_en`, kèm câu Việt gốc và bản dịch sẵn (dùng khi để trống). */
const englishField = (field: SiteField, vi: unknown): SiteField => {
  const viText = plain(vi);
  const ready = Array.isArray(vi)
    ? vi.every((line) => translateVi(String(line)))
    : typeof vi === 'string' && vi !== '' && Boolean(translateVi(vi));
  const fallback = !viText
    ? 'Bản Việt đang trống.'
    : ready
      ? `Để trống = dùng bản dịch sẵn: “${shorten(plain(Array.isArray(vi) ? vi.map((line) => translateVi(String(line))) : translateVi(String(vi))))}”`
      : 'Chưa có bản dịch sẵn — để trống thì trang tiếng Anh hiện câu tiếng Việt.';
  return {
    ...field,
    name: enKey(field.name),
    label: `${field.label} (English)`,
    hint: `Tiếng Việt: “${shorten(viText) || '—'}”. ${fallback}`,
  };
};

const RecordFields = ({ section, lang, record, onChange, onOpenMomentsPicker }: RecordFieldsProps) => {
  const fields =
    lang === 'en'
      ? section.fields.filter(isTranslatable).map((field) => englishField(field, record[field.name]))
      : section.fields.map((field) => {
          // Có bản English riêng thì nhắc cập nhật khi sửa bản Việt
          const en = record[enKey(field.name)];
          const filled = Array.isArray(en) ? en.some((line) => String(line).trim()) : typeof en === 'string' && en.trim() !== '';
          if (!isTranslatable(field) || !filled) return field;
          const note = 'Có bản tiếng Anh riêng — sửa nội dung thì nhớ cập nhật ở chế độ English.';
          return { ...field, hint: field.hint ? `${field.hint} ${note}` : note };
        });
  if (fields.length === 0) return <p className="website-hint">Mục này chỉ có ảnh / link / tuỳ chọn — dùng chung cho cả hai ngôn ngữ.</p>;
  return (
    <div className="form-grid">
      {fields.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          value={record[field.name]}
          onChange={(fieldValue) => onChange({ ...record, [field.name]: fieldValue })}
          onOpenMomentsPicker={onOpenMomentsPicker}
        />
      ))}
    </div>
  );
};

/** Một khối nội dung landing: form các ô, hoặc danh sách mục thêm / xoá / đổi thứ tự được. */
const SectionEditor = ({ section, lang, value, isDirty, onChange, onOpenMomentsPicker }: SectionEditorProps) => {
  const { confirm } = useDialog();
  // Mục vừa thêm mở sẵn để gõ ngay; các mục khác gập lại cho gọn.
  const [lastAddedIndex, setLastAddedIndex] = useState<number | null>(null);
  const items = Array.isArray(value) ? value : [];

  const restoreDefaults = async () => {
    const ok = await confirm({
      title: 'Khôi phục mặc định',
      message: `Điền lại nội dung mặc định cho "${section.label}"? Thay đổi chưa lưu ở mục này sẽ mất (chỉ áp dụng khi bấm Lưu).`,
      confirmLabel: 'Khôi phục',
    });
    if (!ok) return;
    onChange(section.defaults);
  };

  const updateItem = (index: number, item: SiteRecord) => onChange(items.map((current, i) => (i === index ? item : current)));

  const moveItem = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const removeItem = async (index: number) => {
    const title = String(items[index][section.list?.titleField ?? ''] || `#${index + 1}`);
    const ok = await confirm({
      title: 'Xóa mục',
      message: `Xóa "${title}"?`,
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    onChange(items.filter((_, i) => i !== index));
  };

  const addItem = () => {
    onChange([...items, blankSiteItem(section)]);
    setLastAddedIndex(items.length);
  };

  return (
    <section className="card website-section">
      <header className="website-section-head">
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>
            {section.label} {isDirty && <span className="badge badge-amber">Chưa lưu</span>}
          </h3>
          {section.hint && <p className="website-hint">{section.hint}</p>}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={restoreDefaults}>
          Khôi phục mặc định
        </button>
      </header>

      {!section.list ? (
        <RecordFields section={section} lang={lang} record={value as SiteRecord} onChange={onChange} onOpenMomentsPicker={onOpenMomentsPicker} />
      ) : (
        <div className="website-items">
          {items.map((item, index) => (
            <details className="website-item" key={index} open={index === lastAddedIndex}>
              <summary>
                <span className="website-item-title">
                  {index + 1}. {String(item[section.list!.titleField] || '(chưa đặt tên)')}
                </span>
                <span className="cell-actions" onClick={(e) => e.preventDefault()}>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={index === 0} onClick={() => moveItem(index, -1)} aria-label="Lên trên">
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={index === items.length - 1}
                    onClick={() => moveItem(index, 1)}
                    aria-label="Xuống dưới"
                  >
                    ↓
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem(index)} aria-label="Xoá">
                    ✕
                  </button>
                </span>
              </summary>
              <RecordFields section={section} lang={lang} record={item} onChange={(next) => updateItem(index, next)} onOpenMomentsPicker={onOpenMomentsPicker} />
            </details>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={addItem}>
            + Thêm {section.list.itemLabel}
          </button>
        </div>
      )}
    </section>
  );
};

export default SectionEditor;
