import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Nút "đăng nhanh" ở trang Bắt đầu mở màn hình kèm state { compose: true } → mở luôn khung soạn mới.
 * Xoá state ngay sau đó để bấm Back / tải lại không mở lại.
 */
export const useComposeIntent = (openComposer: () => void) => {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if ((location.state as { compose?: boolean } | null)?.compose) {
      openComposer();
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);
};
