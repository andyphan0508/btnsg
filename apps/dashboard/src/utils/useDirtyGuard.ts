import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Theo dõi form có thay đổi chưa lưu: so `snapshot` hiện tại với mốc "sạch".
 * Gọi markClean() ngay khi nạp bài / lưu xong / mở form mới để lấy trạng thái kế tiếp làm mốc.
 * Còn dirty thì chặn đóng tab (beforeunload); confirmLeave() hỏi trước khi thoát bằng nút trong app.
 */
export const useDirtyGuard = (snapshot: string) => {
  const baseline = useRef<string>(snapshot);
  const rebase = useRef(true);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (rebase.current) {
      baseline.current = snapshot;
      rebase.current = false;
    }
    setDirty(snapshot !== baseline.current);
  }, [snapshot]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const markClean = useCallback(() => {
    rebase.current = true;
    setDirty(false);
  }, []);

  const confirmLeave = () => !dirty || window.confirm('Bỏ các thay đổi chưa lưu?');

  return { dirty, markClean, confirmLeave };
};
