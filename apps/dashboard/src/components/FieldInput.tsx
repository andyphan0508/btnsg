import { useRef, useState } from 'react';
import { FiCrop, FiImage, FiUploadCloud, FiX } from 'react-icons/fi';
import { SITE_HERO_THEME_OPTIONS, toSiteImageUrl, type SiteField } from '@btnsg/shared';
import { uploadSiteImage } from '../lib/images';
import { isSupabaseConfigured } from '../lib/supabase';
import ImageCropModal from './ImageCropModal';

/** <datalist> gợi ý tag (tag ảnh Khoảnh khắc) — màn hình Website render một lần. */
export const TAG_DATALIST_ID = 'website-moment-tags';

/** Gợi ý tag ảnh cho các ô "tag" của FieldInput (đặt một lần trong trang). */
export const TagDatalist = ({ tags }: { tags: string[] }) => (
  <datalist id={TAG_DATALIST_ID}>
    {tags.map((tag) => (
      <option key={tag} value={tag} />
    ))}
  </datalist>
);

type FieldInputProps = {
  field: SiteField;
  value: unknown;
  onChange: (value: unknown) => void;
  onOpenMomentsPicker?: (onPicked: (url: string) => void) => void;
};

/** Ô nhập cho một trường nội dung landing — hỗ trợ Crop ảnh, chọn từ Khoảnh khắc & Preset Hero. */
const FieldInput = ({ field, value, onChange, onOpenMomentsPicker }: FieldInputProps) => {
  const text = typeof value === 'string' ? value : '';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cropState, setCropState] = useState<{ src: string; fileName: string; isBlob: boolean } | null>(null);

  const isHeroThemeField = field.name === 'pageHeroTheme' || field.name === 'heroTheme';

  const openCropFromFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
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
    setUploadError(null);
    const uploadedUrl = await uploadSiteImage(croppedFile);
    onChange(uploadedUrl);
  };

  if (field.type === 'checkbox') {
    return (
      <label className="check-item" style={{ padding: 0 }}>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        {field.label}
      </label>
    );
  }

  if (isHeroThemeField) {
    const options = field.options ?? SITE_HERO_THEME_OPTIONS;
    const selected = text || options[0]?.value || 'split';
    return (
      <div className="field span-2">
        <span className="field-label">{field.label}</span>
        <div className="hero-preset-grid" role="radiogroup" aria-label={field.label}>
          {options.map((opt) => {
            const active = selected === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                className={`hero-preset-card${active ? ' is-active' : ''}`}
                onClick={() => onChange(opt.value)}
              >
                <span className={`hero-preset-thumb is-${opt.value}`} aria-hidden="true">
                  <span className="hpt-text">
                    <i />
                    <i />
                  </span>
                  <span className="hpt-media" />
                </span>
                <span className="hero-preset-label">{opt.label}</span>
              </button>
            );
          })}
        </div>
        {field.hint && <small className="website-hint">{field.hint}</small>}
      </div>
    );
  }

  if (field.type === 'image') {
    const imageUrl = toSiteImageUrl(text, 640);
    const fullImageUrl = toSiteImageUrl(text, 1600);
    return (
      <div className="field span-2">
        <span className="field-label">{field.label}</span>
        <div className="website-image">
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
                onClick={() => fileInputRef.current?.click()}
              >
                <FiUploadCloud /> Tải ảnh &amp; Crop
              </button>
            )}
            {isSupabaseConfigured && onOpenMomentsPicker && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onOpenMomentsPicker((pickedUrl) => onChange(pickedUrl))}
              >
                <FiImage /> Chọn từ mục Ảnh
              </button>
            )}
            {fullImageUrl && isSupabaseConfigured && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setCropState({ src: fullImageUrl, fileName: 'hero-cropped.webp', isBlob: false })
                }
              >
                <FiCrop /> Crop lại ảnh
              </button>
            )}
            {text && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
                <FiX /> Bỏ ảnh
              </button>
            )}
          </div>

          <input
            className="input"
            value={text}
            placeholder="Hoặc dán link ảnh (https://… hoặc Google Drive)"
            onChange={(e) => onChange(e.target.value)}
          />

          {uploadError && <span className="website-warn">{uploadError}</span>}
          {text && (imageUrl ? <img src={imageUrl} alt="" /> : <span className="website-warn">Link ảnh không hợp lệ</span>)}
        </div>
        {field.hint && <small className="website-hint">{field.hint}</small>}

        <ImageCropModal
          isOpen={cropState !== null}
          imageSrc={cropState?.src ?? null}
          fileName={cropState?.fileName}
          initialAspect={field.aspect}
          lockAspect={field.aspect !== undefined}
          onClose={closeCropModal}
          onConfirm={handleConfirmCrop}
        />
      </div>
    );
  }

  const renderControl = () => {
    switch (field.type) {
      case 'textarea':
      case 'rich':
        return <textarea className="textarea" rows={3} value={text} onChange={(e) => onChange(e.target.value)} />;
      case 'lines':
        return (
          <textarea
            className="textarea"
            rows={4}
            value={Array.isArray(value) ? value.join('\n') : text}
            onChange={(e) => onChange(e.target.value.split('\n'))}
          />
        );
      case 'select':
        return (
          <select className="select" value={text} onChange={(e) => onChange(e.target.value)}>
            {field.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        );
      case 'tag':
        return (
          <input
            className="input"
            list={TAG_DATALIST_ID}
            value={text}
            placeholder="VD: Trại hè"
            onChange={(e) => onChange(e.target.value)}
          />
        );
      default:
        return (
          <input
            className="input"
            type={field.type === 'url' ? 'url' : 'text'}
            value={text}
            onChange={(e) => onChange(e.target.value)}
          />
        );
    }
  };

  return (
    <label className={`field${['text', 'url', 'select', 'tag'].includes(field.type) ? '' : ' span-2'}`}>
      <span className="field-label">{field.label}</span>
      {renderControl()}
      {field.hint && <small className="website-hint">{field.hint}</small>}
    </label>
  );
};

export default FieldInput;
