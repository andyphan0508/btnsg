import { useEffect, useMemo, useState } from 'react';
import { momentsApi, type Moment } from '../api/momentsApi';
import { isSupabaseConfigured } from '../lib/supabase';
import { useDialog } from './DialogProvider';
import Modal from './Modal';

type MomentsPickerModalProps = {
  isOpen: boolean;
  title: string;
  /** Danh sách ảnh đã có sẵn; bỏ trống thì tự tải lần đầu mở. */
  moments?: Moment[];
  emptyText?: string;
  onPick: (moment: Moment) => void;
  onClose: () => void;
};

/** Chọn 1 ảnh từ mục Ảnh (Khoảnh khắc), có ô tìm theo chương trình / chú thích / tag. */
const MomentsPickerModal = ({
  isOpen,
  title,
  moments,
  emptyText = 'Chưa có ảnh phù hợp trong mục Ảnh.',
  onPick,
  onClose,
}: MomentsPickerModalProps) => {
  const { notify } = useDialog();
  const [loaded, setLoaded] = useState<Moment[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const list = moments ?? loaded;

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    if (moments || loaded.length > 0 || !isSupabaseConfigured) return;
    setLoading(true);
    momentsApi
      .list()
      .then(setLoaded)
      .catch(() => notify('Không tải được danh sách ảnh.', 'error'))
      .finally(() => setLoading(false));
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hits = q ? list.filter((m) => [m.caption, m.album, m.programTitle, ...m.tags].join(' ').toLowerCase().includes(q)) : list;
    return hits.slice(0, 48);
  }, [list, search]);

  return (
    <Modal size="lg" isOpen={isOpen} title={title} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          className="input"
          value={search}
          placeholder="Tìm theo chương trình, chú thích, tag…"
          onChange={(e) => setSearch(e.target.value)}
        />
        {loading ? (
          <div className="cell-muted">Đang tải ảnh…</div>
        ) : filtered.length === 0 ? (
          <div className="cell-muted">{emptyText}</div>
        ) : (
          <div className="moments-picker-grid">
            {filtered.map((m) => (
              <button key={m.id} type="button" className="moments-picker-item" onClick={() => onPick(m)} title={m.caption || m.programTitle || m.album}>
                <img src={m.thumbUrl} alt={m.caption || m.album} loading="lazy" />
                <span>{m.caption || m.programTitle || m.album || 'Ảnh'}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default MomentsPickerModal;
