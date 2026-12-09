import { useRef, type ChangeEvent } from 'react';
import { FiImage, FiMusic, FiSave, FiTrash2, FiUpload } from 'react-icons/fi';
import { DEFAULT_ACCENT, MUSIC_SLOTS, resultsOf, type QuizSet, type QuizTheme } from '../../../api/quizApi';
import { imageUrl } from '../../../lib/images';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import Stage, { type StageView } from './Stage';

// Các thẻ của màn Nhạc & giao diện (/do-kinh-thanh/giao-dien).

const SWATCHES = ['#f5c77a', '#ffd166', '#ff9f80', '#f78fb3', '#c3a6ff', '#7cc6fe', '#7ee0c3', '#a8e06c'];
export type Slot = (typeof MUSIC_SLOTS)[number]['key'];
export type PreviewPhase = 'lobby' | 'reveal' | 'podium';
type Results = ReturnType<typeof resultsOf>;
type Update = (patch: Partial<QuizTheme>) => void;

/** Chọn file rồi xoá giá trị ô để chọn lại cùng file vẫn kích hoạt onChange. */
const takeFile = (e: ChangeEvent<HTMLInputElement>, use: (file: File) => void) => {
  const file = e.target.files?.[0];
  if (file) use(file);
  e.target.value = '';
};

type TargetProps = {
  sets: QuizSet[];
  target: string;
  set: QuizSet | undefined;
  ownTheme: boolean;
  busy: boolean;
  onPick: (id: string) => void;
  onUseDefault: () => void;
  onCreateOwn: () => void;
};

export const ThemeTargetCard = ({ sets, target, set, ownTheme, busy, onPick, onUseDefault, onCreateOwn }: TargetProps) => (
  <Card>
    <label className="field-label" htmlFor="qt-target">Áp dụng cho</label>
    <select id="qt-target" className="select" value={target} onChange={(e) => onPick(e.target.value)}>
      <option value="default">Mặc định — mọi bộ đề</option>
      {sets.map((s) => (
        <option key={s.id} value={s.id}>
          {s.title}
          {s.theme ? ' (riêng)' : ''}
        </option>
      ))}
    </select>
    {set && (
      <p className="website-hint" style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {ownTheme ? 'Bộ đề này có giao diện riêng.' : 'Bộ đề này đang dùng giao diện mặc định.'}
        {ownTheme ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onUseDefault} disabled={busy}>
            Dùng lại mặc định
          </button>
        ) : (
          <button type="button" className="btn btn-outline btn-sm" onClick={onCreateOwn}>
            Tạo giao diện riêng
          </button>
        )}
      </p>
    )}
  </Card>
);

export const AccentCard = ({ theme, onUpdate }: { theme: QuizTheme; onUpdate: Update }) => (
  <Card title="Màu nhấn">
    <div className="qt-swatches">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          className={`qt-swatch${(theme.accent ?? DEFAULT_ACCENT) === c ? ' is-on' : ''}`}
          style={{ background: c }}
          aria-label={`Màu ${c}`}
          onClick={() => onUpdate({ accent: c })}
        />
      ))}
      <label className="qt-swatch qt-custom" title="Chọn màu khác">
        <input type="color" value={theme.accent ?? DEFAULT_ACCENT} onChange={(e) => onUpdate({ accent: e.target.value })} />
      </label>
    </div>
    <p className="website-hint">Dùng cho mã phòng, đồng hồ, tên hạng nhất… Nên chọn màu sáng vì nền màn chiếu tối.</p>
  </Card>
);

export const BackgroundCard = ({ theme, uploading, onUpload, onUpdate }: { theme: QuizTheme; uploading: boolean; onUpload: (file: File) => void; onUpdate: Update }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Card title="Ảnh nền">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => takeFile(e, onUpload)} />
      {theme.background ? (
        <div className="qt-bg">
          <img src={imageUrl(theme.background)} alt="Ảnh nền màn chiếu" />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()} disabled={uploading}>
              <FiImage /> Đổi ảnh
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUpdate({ background: undefined, dim: undefined })}>
              <FiTrash2 /> Bỏ ảnh nền
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()} disabled={uploading}>
          <FiUpload /> {uploading ? 'Đang tải ảnh…' : 'Tải ảnh nền (ngang 16:9)'}
        </button>
      )}
      {theme.background && (
        <label className="qt-range">
          <span>Độ tối phủ lên ảnh: {Math.round((theme.dim ?? 0.55) * 100)}%</span>
          <input type="range" min={0.2} max={0.9} step={0.05} value={theme.dim ?? 0.55} onChange={(e) => onUpdate({ dim: Number(e.target.value) })} />
        </label>
      )}
    </Card>
  );
};

type MusicProps = { theme: QuizTheme; busy: string | null; onUpload: (slot: Slot, file: File) => void; onUpdate: Update };

export const MusicCard = ({ theme, busy, onUpload, onUpdate }: MusicProps) => (
  <Card title="Nhạc nền">
    <p className="website-hint" style={{ marginTop: 0 }}>
      Phát trên cửa sổ màn chiếu (lặp lại). Bảng điều khiển có nút tắt tiếng và chỉnh âm lượng. MP3/M4A/OGG, nên dưới 5MB.
    </p>
    {MUSIC_SLOTS.map((slot) => {
      const path = theme.music?.[slot.key];
      return (
        <div key={slot.key} className="qt-track">
          <div className="qt-track-head">
            <FiMusic />
            <div>
              <strong>{slot.label}</strong>
              <small>{slot.hint}</small>
            </div>
            <label className={`btn btn-outline btn-sm${busy === slot.key ? ' is-busy' : ''}`}>
              <FiUpload /> {busy === slot.key ? 'Đang tải…' : path ? 'Đổi' : 'Chọn nhạc'}
              <input
                type="file"
                hidden
                accept=".mp3,.m4a,.ogg,.opus,audio/mpeg,audio/mp4,audio/ogg"
                onChange={(e) => takeFile(e, (file) => onUpload(slot.key, file))}
              />
            </label>
            {path && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Bỏ nhạc ${slot.label}`}
                onClick={() => onUpdate({ music: { ...theme.music, [slot.key]: undefined } })}
              >
                <FiTrash2 />
              </button>
            )}
          </div>
          {path && <audio controls preload="none" src={imageUrl(path)} />}
        </div>
      );
    })}
    <label className="qt-range">
      <span>Âm lượng: {Math.round((theme.music?.volume ?? 0.6) * 100)}%</span>
      <input
        type="range"
        min={0.05}
        max={1}
        step={0.05}
        value={theme.music?.volume ?? 0.6}
        onChange={(e) => onUpdate({ music: { ...theme.music, volume: Number(e.target.value) } })}
      />
    </label>
  </Card>
);

type ResultsProps = { title: string; results: Results; onChange: (patch: Partial<Results>) => void };

export const ResultsCard = ({ title, results, onChange }: ResultsProps) => (
  <Card title="Kết quả chung cuộc">
    <Field label="Tiêu đề" htmlFor="qt-title">
      <input id="qt-title" className="input" maxLength={100} value={title} placeholder="Kết quả chung cuộc" onChange={(e) => onChange({ title: e.target.value })} />
    </Field>
    <label className="qt-check">
      <input type="checkbox" checked={results.showTime} onChange={(e) => onChange({ showTime: e.target.checked })} /> Hiện tổng thời gian trả lời
    </label>
    <label className="qt-check">
      <input type="checkbox" checked={results.showScore} onChange={(e) => onChange({ showScore: e.target.checked })} /> Hiện điểm
    </label>
    <Field label="Số người hiện trên màn chiếu" htmlFor="qt-count" style={{ marginTop: 10 }}>
      <select id="qt-count" className="select" value={results.listCount} onChange={(e) => onChange({ listCount: Number(e.target.value) })}>
        {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <option key={n} value={n}>
            {n === 3 ? 'Chỉ top 3 (bục vinh quang)' : `Top ${n}`}
          </option>
        ))}
      </select>
    </Field>
  </Card>
);

const PREVIEWS: [PreviewPhase, string][] = [
  ['lobby', 'Phòng chờ'],
  ['reveal', 'Câu hỏi'],
  ['podium', 'Kết quả'],
];

type PreviewProps = {
  preview: PreviewPhase;
  view: StageView;
  saveLabel: string;
  canSave: boolean;
  onPreview: (phase: PreviewPhase) => void;
  onSave: () => void;
};

/** Cột phải: xem trước màn chiếu bằng dữ liệu mẫu + nút lưu. */
export const ThemePreviewPanel = ({ preview, view, saveLabel, canSave, onPreview, onSave }: PreviewProps) => (
  <div className="qt-side">
    <div className="segmented" role="group" aria-label="Xem trước">
      {PREVIEWS.map(([key, label]) => (
        <button key={key} type="button" className={preview === key ? 'active' : undefined} onClick={() => onPreview(key)}>
          {label}
        </button>
      ))}
    </div>
    <div className="qs-screen qt-preview">
      <Stage key={preview} view={view} pin="123456" />
    </div>
    <button type="button" className="btn btn-primary" onClick={onSave} disabled={!canSave}>
      <FiSave /> {saveLabel}
    </button>
  </div>
);
