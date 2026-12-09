import { FiSave, FiSend } from 'react-icons/fi';

type NewsEditorBarProps = {
  dirty: boolean;
  /** Lưu = gửi Trưởng ban duyệt. */
  staged: boolean;
  saving: boolean;
  disabled: boolean;
  onCancel: () => void;
  onSave: () => void;
};

/** Thanh dính đáy trình soạn: trạng thái lưu + Hủy + Lưu / Gửi duyệt. */
const NewsEditorBar = ({ dirty, staged, saving, disabled, onCancel, onSave }: NewsEditorBarProps) => (
  <div className="sticky-actions">
    <span className={dirty ? 'save-state dirty' : 'save-state'}>{dirty ? '● Chưa lưu' : '✓ Đã lưu'}</span>
    <button type="button" className="btn btn-ghost" onClick={onCancel}>
      Hủy
    </button>
    <button type="button" className="btn btn-primary" disabled={disabled} onClick={onSave}>
      {staged ? <FiSend /> : <FiSave />} {saving ? 'Đang xử lý…' : staged ? 'Gửi duyệt' : 'Lưu bài'}
    </button>
  </div>
);

export default NewsEditorBar;
