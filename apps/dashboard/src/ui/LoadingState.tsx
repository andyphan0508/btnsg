import { createPortal } from 'react-dom';

type LoadingStateProps = {
  label?: string;
};

/**
 * Đang tải: hộp nhỏ nổi giữa màn hình, phía sau làm mờ (không trắng trang). Hiện sau ~150ms để phản hồi
 * nhanh không bị nháy. Chừa một khoảng trống trong trang để bố cục không giật khi dữ liệu về.
 */
const LoadingState = ({ label = 'Đang tải dữ liệu…' }: LoadingStateProps) => {
  const popup = (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-pop">
        <div className="spinner" />
        <span>{label}</span>
      </div>
    </div>
  );
  return (
    <>
      <div className="loading-space" aria-hidden="true" />
      {typeof document !== 'undefined' ? createPortal(popup, document.body) : popup}
    </>
  );
};

export default LoadingState;
