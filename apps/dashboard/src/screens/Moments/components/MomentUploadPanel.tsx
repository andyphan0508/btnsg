import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { FiCalendar, FiExternalLink, FiUploadCloud } from 'react-icons/fi';
import { getIsoWeekInfo, type Program } from '@btnsg/shared';
import { parseTags, type Moment } from '../../../api/momentsApi';
import { LANDING_URL } from '../../../api/siteContentApi';
import { migrateImagesToR2 } from '../../../api/imageMigration';
import { usesR2 } from '../../../lib/images';
import { useDialog } from '../../../components/DialogProvider';
import StorageBanner, { STORAGE_BLOCKED_TIP } from '../../../components/StorageBanner';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import { todayIsoDate } from '../../../utils/format';
import { formatBytes } from '../../../utils/imageCompress';

/** Supabase Free: 1GB lưu file. Ảnh đăng trước khi có cột bytes ước lượng ~300KB. */
const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
const ESTIMATED_MOMENT_BYTES = 300 * 1024;

export type UploadProgress = { done: number; total: number; failed: string[]; bytes: number };
export type UploadMeta = {
  album: string;
  caption: string;
  takenOn: string;
  tags: string[];
  programId: string | null;
  programTitle: string;
};

type MomentUploadPanelProps = {
  /** Thu gọn: ẩn khung nhưng giữ nguyên chương trình / tag đang chọn. */
  hidden: boolean;
  moments: Moment[];
  /** Dung lượng Supabase ngoài ảnh (audio…) — để tính phần trăm đã dùng. */
  extraBytes: number;
  programs: Program[];
  albums: string[];
  allTags: string[];
  progress: UploadProgress | null;
  isUploading: boolean;
  storageBlocked: boolean;
  onUpload: (files: File[], meta: UploadMeta) => void;
};

/** Khung "Đăng ảnh buổi nhóm": chọn chương trình / ngày / tag rồi kéo-thả nhiều ảnh. */
const MomentUploadPanel = ({
  hidden,
  moments,
  extraBytes,
  programs,
  albums,
  allTags,
  progress,
  isUploading,
  storageBlocked,
  onUpload,
}: MomentUploadPanelProps) => {
  const { confirm } = useDialog();
  const [selectedProgramId, setSelectedProgramId] = useState<string>('');
  const [album, setAlbum] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [takenOn, setTakenOn] = useState<string>(todayIsoDate());
  const [tagsText, setTagsText] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [migration, setMigration] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const usedBytes = useMemo(
    () => extraBytes + moments.reduce((sum, m) => sum + (m.bytes ?? ESTIMATED_MOMENT_BYTES), 0),
    [moments, extraBytes],
  );
  const usedPercent = Math.min(100, (usedBytes / STORAGE_LIMIT_BYTES) * 100);
  const weekInfo = takenOn ? getIsoWeekInfo(takenOn) : null;
  const canPick = !isUploading && !storageBlocked;

  const upload = (files: File[]) => {
    const chosen = programs.find((p) => p.id === selectedProgramId) ?? null;
    const programTitle = chosen?.title || album.trim();
    onUpload(files, {
      album: album.trim() || programTitle,
      caption: caption.trim(),
      takenOn,
      tags: parseTags(tagsText),
      programId: chosen?.id ?? null,
      programTitle,
    });
  };

  const onSelectProgram = (programId: string) => {
    setSelectedProgramId(programId);
    const chosen = programs.find((p) => p.id === programId);
    if (chosen) {
      setAlbum(chosen.title);
      if (chosen.date) setTakenOn(chosen.date);
    }
  };

  const onToggleQuickTag = (tag: string) => {
    const current = parseTags(tagsText);
    setTagsText((current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]).join(', '));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) upload([...event.target.files]);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    upload([...event.dataTransfer.files]);
  };

  const runMigration = async (): Promise<void> => {
    const confirmed = await confirm({
      title: 'Đồng bộ ảnh sang Cloudflare R2',
      message: 'Chép toàn bộ ảnh cũ từ Supabase sang kho R2? Ảnh trên Supabase vẫn giữ nguyên, chạy lại nhiều lần cũng an toàn.',
      confirmLabel: 'Bắt đầu chép',
    });
    if (!confirmed) return;
    try {
      const result = await migrateImagesToR2(setMigration);
      setMigration(
        result.failed.length === 0
          ? `Xong — đã kiểm tra ${result.files} file, tất cả đã có trên R2.`
          : `Xong ${result.files} file, ${result.failed.length} lỗi: ${result.failed.slice(0, 3).join('; ')}`,
      );
    } catch (error) {
      setMigration(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Card title="Đăng ảnh buổi nhóm" hidden={hidden}>
      {usesR2 && <StorageBanner refreshKey={moments.length} />}
      {!usesR2 && moments.length > 0 && (
        <div style={styles.usage} title="Gói Supabase miễn phí có 1GB lưu ảnh.">
          <progress max={100} value={usedPercent} style={styles.progressBar} />
          <span className="cell-muted">
            Đã dùng ~{formatBytes(usedBytes)} / 1 GB · còn khoảng{' '}
            {Math.max(0, Math.floor((STORAGE_LIMIT_BYTES - usedBytes) / ESTIMATED_MOMENT_BYTES)).toLocaleString('vi-VN')} ảnh
          </span>
        </div>
      )}

      <div className="form-grid">
        {programs.length > 0 && (
          <Field label="Gắn với Chương trình buổi nhóm">
            <select className="select" value={selectedProgramId} onChange={(e) => onSelectProgram(e.target.value)}>
              <option value="">— Không gắn / nhập tay bên dưới —</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.date} · {p.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Chương trình / Album">
          <input
            className="input"
            list="moment-albums"
            value={album}
            placeholder="VD: Thờ phượng Chúa Nhật · Trại hè 2026"
            onChange={(e) => setAlbum(e.target.value)}
          />
          <datalist id="moment-albums">
            {albums.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>
        <Field label="Ngày buổi nhóm (tự tính Tuần)">
          <input className="input" type="date" value={takenOn} onChange={(e) => setTakenOn(e.target.value)} />
          {weekInfo && (
            <span className="cell-muted" style={{ fontSize: '0.78rem' }}>
              <FiCalendar style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {weekInfo.label}
            </span>
          )}
        </Field>
        <Field label="Chú thích ảnh (tùy chọn)">
          <input className="input" value={caption} placeholder="VD: Ban hát lễ tôn vinh Chúa" onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <Field label="Tag hình ảnh (cách nhau bằng dấu phẩy)" wide>
          <input
            className="input"
            value={tagsText}
            placeholder="VD: Truyền giảng, Thờ phượng, Công tác xã hội"
            onChange={(e) => setTagsText(e.target.value)}
          />
          {allTags.length > 0 && (
            <div style={styles.tagChips}>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`btn btn-sm ${parseTags(tagsText).includes(tag) ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => onToggleQuickTag(tag)}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </Field>
      </div>

      <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" multiple style={{ display: 'none' }} onChange={handleFileChange} />
      <div
        role="button"
        tabIndex={0}
        aria-disabled={storageBlocked}
        title={storageBlocked ? STORAGE_BLOCKED_TIP : undefined}
        style={{ ...styles.dropZone, ...(isDragging ? styles.dropZoneActive : null) }}
        onClick={() => canPick && fileInputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && canPick && fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <FiUploadCloud size={28} />
        <b>{isUploading ? 'Đang tải ảnh lên…' : 'Chọn hoặc kéo-thả nhiều ảnh vào đây'}</b>
        <span className="cell-muted">Chương trình, ngày (tuần) và tag ở trên áp dụng cho toàn bộ lượt ảnh này.</span>
      </div>

      {progress && (
        <div style={styles.progress}>
          <progress max={progress.total} value={progress.done} style={styles.progressBar} />
          <span className="cell-muted">
            {progress.done}/{progress.total} ảnh
            {progress.done > progress.failed.length && ` · TB ${formatBytes(progress.bytes / (progress.done - progress.failed.length))}/ảnh`}
            {progress.failed.length > 0 && ` · ${progress.failed.length} lỗi`}
            {!isUploading && progress.failed.length === 0 && ' · Xong!'}
          </span>
        </div>
      )}
      {progress && !isUploading && progress.done > progress.failed.length && (
        <div className="wp-saved-banner" style={{ marginTop: 12, marginBottom: 0 }}>
          <span>Đã đăng {progress.done - progress.failed.length} ảnh.</span>
          {LANDING_URL && (
            <a href={`${LANDING_URL}/thu-vien`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
              <FiExternalLink /> Xem trên web
            </a>
          )}
        </div>
      )}
      {progress && progress.failed.length > 0 && (
        <div className="form-error">
          {progress.failed.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}

      {usesR2 && (
        <div style={styles.migrate}>
          <span className="cell-muted" style={{ fontSize: '0.8rem' }}>
            Nếu vừa bật Cloudflare R2, bạn có thể chép ảnh cũ từ Supabase sang R2:
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={runMigration} disabled={migration?.startsWith('Đang') ?? false}>
            Chép ảnh cũ sang R2
          </button>
          {migration && <div className="cell-muted" style={{ width: '100%', fontSize: '0.8rem' }}>{migration}</div>}
        </div>
      )}
    </Card>
  );
};

export default MomentUploadPanel;

const styles = {
  dropZone: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    padding: '24px 16px',
    borderRadius: 10,
    border: '1.5px dashed var(--line-strong)',
    textAlign: 'center' as const,
    cursor: 'pointer',
  },
  dropZoneActive: { borderColor: 'var(--brand)', background: 'var(--brand-soft)' },
  progress: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 },
  progressBar: { flex: 1, height: 8 },
  usage: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 },
  tagChips: { display: 'flex', flexWrap: 'wrap' as const, gap: 6, marginTop: 8 },
  migrate: {
    marginTop: 14,
    paddingTop: 12,
    borderTop: '1px solid var(--line)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap' as const,
  },
};
