import { useEffect, useMemo, useState } from 'react';
import { momentsApi, type Moment } from '../../../api/momentsApi';
import { newsApi } from '../../../api/newsApi';
import { useDialog } from '../../../components/DialogProvider';
import Modal from '../../../components/Modal';

export type PickerMode = 'content' | 'cover';

type MomentsPickerModalProps = {
  mode: PickerMode | null;
  onPick: (moment: Moment) => void;
  onClose: () => void;
};

/** Chọn 1 ảnh từ mục Ảnh (Khoảnh khắc): làm bìa hoặc chèn vào bài. Tải danh sách lần đầu mở. */
const MomentsPickerModal = ({ mode, onPick, onClose }: MomentsPickerModalProps) => {
  const { notify } = useDialog();
  const [list, setList] = useState<Moment[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');

  useEffect(() => {
    if (!mode) return;
    setSearch('');
    if (list.length > 0 || !newsApi.isConfigured()) return;
    setLoading(true);
    momentsApi
      .list()
      .then(setList)
      .catch(() => notify('Không tải được danh sách ảnh.', 'error'))
      .finally(() => setLoading(false));
  }, [mode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hits = q ? list.filter((m) => [m.caption, m.album, m.programTitle, ...m.tags].join(' ').toLowerCase().includes(q)) : list;
    return hits.slice(0, 48);
  }, [list, search]);

  return (
    <Modal
      size="lg"
      isOpen={mode !== null}
      title={mode === 'cover' ? 'Chọn ảnh đại diện từ mục Ảnh' : 'Chèn ảnh từ mục Ảnh'}
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          className="input"
          value={search}
          placeholder="Tìm ảnh theo chương trình, chú thích, tag…"
          onChange={(e) => setSearch(e.target.value)}
        />
        {loading ? (
          <div className="cell-muted">Đang tải ảnh…</div>
        ) : filtered.length === 0 ? (
          <div className="cell-muted">Không có ảnh phù hợp trong mục Ảnh.</div>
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
