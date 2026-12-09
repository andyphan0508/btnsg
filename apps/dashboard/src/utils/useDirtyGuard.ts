import { useCallback, useEffect, useRef, useState } from 'react';
import { useDialog } from '../components/DialogProvider';

/**
 * Theo dõi form có thay đổi chưa lưu: so `snapshot` hiện tại với mốc "sạch".
 * Gọi markClean() khi nạp bài / lưu xong / mở form mới / đóng form: lần render kế tiếp luôn lấy làm mốc
 * (kể cả khi snapshot không đổi), nên chỉnh sửa đầu tiên của form trống vẫn bị tính là thay đổi.
 * Còn dirty thì chặn đóng tab (beforeunload); confirmLeave() hỏi trước khi thoát bằng nút trong app.
 */
export const useDirtyGuard = (snapshot: string) => {
  const { confirm } = useDialog();
  const baseline = useRef<string>(snapshot);
  const rebase = useRef(false);
  const [epoch, setEpoch] = useState(0);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (rebase.current) {
      baseline.current = snapshot;
      rebase.current = false;
    }
    setDirty(snapshot !== baseline.current);
  }, [snapshot, epoch]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const markClean = useCallback(() => {
    rebase.current = true;
    setDirty(false);
    setEpoch((n) => n + 1);
  }, []);

  const confirmLeave = async () =>
    !dirty ||
    confirm({ title: 'Bỏ thay đổi?', message: 'Bạn có thay đổi chưa lưu. Rời đi sẽ mất các thay đổi này.', confirmLabel: 'Bỏ thay đổi', danger: true });

  return { dirty, markClean, confirmLeave };
};
