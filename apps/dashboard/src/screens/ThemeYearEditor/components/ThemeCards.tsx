import { useRef, type ChangeEvent, type CSSProperties } from 'react';
import { FiBookOpen, FiMusic, FiUploadCloud, FiX } from 'react-icons/fi';
import type { SiteRecord } from '@btnsg/shared';
import Card from '../../../components/Card';
import Field from '../../../components/Field';

type SetField = (key: string, value: string) => void;

const NO_MARGIN = { margin: 0 };
const GAP_TOP = { marginTop: 12 };
const GAP_TOP_LAST = { marginTop: 12, marginBottom: 0 };
const ICON = { verticalAlign: '-2px', marginRight: 6 };

/** Ô nhập một khoá của themeYear: input một dòng, hoặc textarea khi có `rows`. */
const ThemeField = ({ draft, name, label, onField, rows, placeholder, style }: {
  draft: SiteRecord;
  name: string;
  label: string;
  onField: SetField;
  rows?: number;
  placeholder?: string;
  style?: CSSProperties;
}) => (
  <Field label={label} style={style}>
    {rows ? (
      <textarea className="textarea" rows={rows} value={String(draft[name] ?? '')} placeholder={placeholder} onChange={(e) => onField(name, e.target.value)} />
    ) : (
      <input className="input" value={String(draft[name] ?? '')} placeholder={placeholder} onChange={(e) => onField(name, e.target.value)} />
    )}
  </Field>
);

export const ThemeVerseCard = ({ draft, onField }: { draft: SiteRecord; onField: SetField }) => (
  <Card title={<><FiBookOpen style={ICON} />Chủ đề &amp; Câu Kinh Thánh năm</>}>
    <div className="form-grid">
      <ThemeField draft={draft} onField={onField} name="eyebrow" label="Nhãn năm (VD: Chủ đề năm 2026)" style={NO_MARGIN} />
      <ThemeField draft={draft} onField={onField} name="title" label="Tên Chủ đề" style={NO_MARGIN} />
    </div>
    <ThemeField draft={draft} onField={onField} name="verse" label="Câu Kinh Thánh gốc (đầy đủ)" rows={3} style={GAP_TOP} />
    <div className="form-grid">
      <ThemeField draft={draft} onField={onField} name="ref" label="Địa chỉ Kinh Thánh (VD: II Ti-mô-thê 3:14-15)" style={NO_MARGIN} />
      <ThemeField draft={draft} onField={onField} name="excerpt" label="Câu gốc rút gọn (khối Trang chủ)" style={NO_MARGIN} />
    </div>
    <ThemeField draft={draft} onField={onField} name="note" label="Đoạn giới thiệu / ghi chú cuối trang" rows={2} style={GAP_TOP_LAST} />
  </Card>
);

type SongProps = {
  draft: SiteRecord;
  onField: SetField;
  canUpload: boolean;
  uploading: boolean;
  onUploadSheet: (event: ChangeEvent<HTMLInputElement>) => void;
};

export const ThemeSongCard = ({ draft, onField, canUpload, uploading, onUploadSheet }: SongProps) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const sheetRaw = String(draft.songSheetUrl ?? '').trim();
  return (
    <Card title={<><FiMusic style={ICON} />Bài hát khẩu hiệu &amp; Sheet nhạc (Popup trên web)</>}>
      <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden onChange={onUploadSheet} />
      <div className="form-grid">
        <ThemeField draft={draft} onField={onField} name="song" label="Tên bài hát khẩu hiệu" placeholder="VD: TC 271 — Ngài Dìu Dắt Tôi" style={NO_MARGIN} />
        <ThemeField draft={draft} onField={onField} name="songAuthor" label="Nguồn / Tác giả" placeholder="VD: Thánh Ca 271" style={NO_MARGIN} />
      </div>
      <ThemeField
        draft={draft}
        onField={onField}
        name="songLyrics"
        label="Lời bài hát (hiện khi nhấn vào bài hát)"
        rows={7}
        placeholder={'1. Lời phiên khúc 1...\n\nĐK: Lời điệp khúc...'}
        style={GAP_TOP}
      />
      <Field label="Bản Sheet nhạc (Tải ảnh lên hoặc dán link ảnh / PDF / Google Drive)" style={GAP_TOP}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          {canUpload && (
            <button type="button" className="btn btn-outline btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <FiUploadCloud /> {uploading ? 'Đang tải sheet…' : 'Tải ảnh Sheet nhạc lên'}
            </button>
          )}
          {sheetRaw && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onField('songSheetUrl', '')}>
              <FiX /> Gỡ sheet
            </button>
          )}
        </div>
        <input
          className="input"
          value={sheetRaw}
          placeholder="https://... (link ảnh PNG/JPG, PDF hoặc Google Drive file)"
          onChange={(e) => onField('songSheetUrl', e.target.value)}
        />
      </Field>
      <ThemeField
        draft={draft}
        onField={onField}
        name="songAudioUrl"
        label="Link nghe thử / YouTube (tùy chọn)"
        placeholder="https://www.youtube.com/watch?v=... hoặc link MP3"
        style={GAP_TOP_LAST}
      />
    </Card>
  );
};
