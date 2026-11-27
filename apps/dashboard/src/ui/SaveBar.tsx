import type { ReactNode } from 'react';
import { FiSave } from 'react-icons/fi';

interface SaveBarProps {
  /** Số mục đang chờ lưu (0 = đã lưu hết). */
  dirtyCount: number;
  isSaving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saveLabel?: string;
  children?: ReactNode;
}

/** Thanh Lưu / Hủy dính đáy: hết thay đổi thì chỉ hiện chữ "Đã lưu" thay vì nút mờ. */
const SaveBar = ({ dirtyCount, isSaving, onSave, onDiscard, saveLabel, children }: SaveBarProps) => (
  <div className="sticky-actions">
    {dirtyCount > 0 ? (
      <>
        <span className="save-state dirty">● Chưa lưu</span>
        {children}
        <button type="button" className="btn btn-ghost" disabled={isSaving} onClick={onDiscard}>
          Hủy thay đổi
        </button>
        <button type="button" className="btn btn-primary" disabled={isSaving} onClick={onSave}>
          <FiSave /> {isSaving ? 'Đang lưu…' : saveLabel ?? `Lưu ${dirtyCount} mục`}
        </button>
      </>
    ) : (
      <span className="save-state">✓ Đã lưu</span>
    )}
  </div>
);

export default SaveBar;
