import { useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { deleteImages, imageUrl, listStoredFiles } from '../../../lib/images';
import { extractKeys, findOrphans, type StoredFile } from '../../../lib/orphans';
import { formatBytes } from '../../../utils/imageCompress';
import { useDialog } from '../../../components/DialogProvider';
import Card from '../../../components/Card';
import FormError from '../../../components/FormError';

// Bảng có thể chứa link ảnh/audio. Đọc nguyên dòng rồi tìm key bằng regex nên cột nào cũng được tính.
// Không gom được bảng nào → dừng, KHÔNG đoán (thiếu dữ liệu = xoá nhầm ảnh đang dùng).
// change_requests: ảnh/nhạc các ban đã tải lên nhưng thay đổi chưa duyệt — chưa có ở bảng nào khác.
const TABLES = ['site_content', 'posts', 'moments', 'notes', 'programs', 'quiz_sets', 'quiz_settings', 'change_requests'];
// Bảng có thể chưa tạo (migration chưa chạy) → chưa có dòng nào dùng ảnh, bỏ qua được.
const OPTIONAL_TABLES = new Set(['quiz_sets', 'quiz_settings', 'change_requests']);
const PAGE = 1000;

async function collectReferencedKeys(): Promise<Set<string>> {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  const keys = new Set<string>();
  for (const table of TABLES) {
    for (let from = 0; ; from += PAGE) {
      // Yêu cầu đã duyệt thì ảnh nằm ở bảng thật rồi — chỉ tính yêu cầu còn mở.
      const query =
        table === 'change_requests'
          ? supabase.from(table).select('payload').neq('status', 'approved')
          : supabase.from(table).select('*');
      const { data, error } = await query.range(from, from + PAGE - 1);
      if (error && OPTIONAL_TABLES.has(table) && /does not exist|schema cache/.test(error.message)) break;
      if (error) throw new Error(`Không đọc được bảng ${table}: ${error.message}`);
      extractKeys(JSON.stringify(data)).forEach((key) => keys.add(key));
      if ((data?.length ?? 0) < PAGE) break;
    }
  }
  return keys;
}

type Props = { onDeleted: () => void };

/** Quét R2 tìm ảnh/audio không dòng dữ liệu nào còn dùng, cho xem và xoá. */
const OrphanCleanup = ({ onDeleted }: Props) => {
  const { confirm, notify } = useDialog();
  const [orphans, setOrphans] = useState<StoredFile[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<'scan' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const scan = async () => {
    setBusy('scan');
    setError(null);
    try {
      const [listed, referenced] = await Promise.all([listStoredFiles(), collectReferencedKeys()]);
      const found = findOrphans(listed.files, referenced);
      setOrphans(found);
      setSelected(new Set());
      setNote(
        `Đã quét ${listed.files.length.toLocaleString('vi-VN')} file${listed.truncated ? ' (kho lớn — mới quét 20.000 file đầu)' : ''}.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const sizeOf = (keys: Iterable<string>, list: StoredFile[]) => {
    const set = new Set(keys);
    return list.filter((file) => set.has(file.key)).reduce((sum, file) => sum + file.size, 0);
  };
  const total = useMemo(() => (orphans ? sizeOf(orphans.map((f) => f.key), orphans) : 0), [orphans]);
  const picked = orphans ? sizeOf(selected, orphans) : 0;

  const remove = async () => {
    if (!orphans || selected.size === 0) return;
    const ok = await confirm({
      title: 'Xoá file không còn dùng',
      message: `Xoá ${selected.size} file (${formatBytes(picked)}) khỏi kho R2? Không hoàn tác được.`,
      confirmLabel: 'Xoá',
      danger: true,
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteImages([...selected]);
      setOrphans(orphans.filter((file) => !selected.has(file.key)));
      setSelected(new Set());
      onDeleted();
      notify('Đã xoá.', 'ok');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <Card className="stx-card">
      <div className="stx-clean-head">
        <div>
          <h3 className="stx-card-title">Dọn kho ảnh</h3>
          <p className="cell-muted">
            Tìm ảnh và audio không còn bài, trang web, khoảnh khắc hay bài giảng nào dùng (ví dụ ảnh đã thay), xoá để lấy lại
            dung lượng. File tải lên trong 24 giờ gần đây luôn được giữ lại.
          </p>
        </div>
        <button type="button" className={`btn ${orphans ? 'btn-outline' : 'btn-primary'}`} disabled={busy !== null} onClick={scan}>
          {busy === 'scan' ? 'Đang quét…' : orphans ? 'Quét lại' : 'Quét ảnh không còn dùng'}
        </button>
      </div>
      {orphans && orphans.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="cell-muted">
              <input
                type="checkbox"
                checked={selected.size === orphans.length}
                onChange={(e) => setSelected(e.target.checked ? new Set(orphans.map((f) => f.key)) : new Set())}
              />{' '}
              Chọn tất cả
            </label>
            <button type="button" className="btn btn-danger" disabled={busy !== null || selected.size === 0} onClick={remove}>
              {busy === 'delete' ? 'Đang xoá…' : `Xoá ${selected.size} file (${formatBytes(picked)})`}
            </button>
        </div>
      )}
      <FormError message={error} />
      {orphans && (
        <div className="cell-muted">
          {note} {orphans.length === 0 ? 'Không có file nào thừa.' : `${orphans.length} file thừa, có thể giải phóng ${formatBytes(total)}.`}
        </div>
      )}
      {orphans && orphans.length > 0 && (
        <div className="stats-orphans">
          {orphans.map((file) => (
            <label key={file.key} className={`stats-orphan${selected.has(file.key) ? ' selected' : ''}`}>
              {file.key.startsWith('audio/') ? (
                <div className="stats-orphan-thumb">Audio</div>
              ) : (
                <img className="stats-orphan-thumb" src={imageUrl(file.key)} alt="" loading="lazy" />
              )}
              <span>
                <input type="checkbox" checked={selected.has(file.key)} onChange={() => toggle(file.key)} />{' '}
                {formatBytes(file.size)}
              </span>
              <span className="cell-muted">{new Date(file.uploaded).toLocaleDateString('vi-VN')}</span>
            </label>
          ))}
        </div>
      )}
    </Card>
  );
};

export default OrphanCleanup;
