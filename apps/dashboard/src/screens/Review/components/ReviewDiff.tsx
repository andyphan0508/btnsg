import { useEffect, useState } from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import { changedSince, type ChangeRequest } from '../../../api/changeRequests';
import { imageUrl } from '../../../lib/images';
import { FIELD, HIDDEN, show } from '../reviewModel';

/** So sánh trước / sau của một yêu cầu; cảnh báo nếu mục đã bị sửa sau khi gửi. */
const ReviewDiff = ({ change }: { change: ChangeRequest }) => {
  const [stale, setStale] = useState<string[]>([]);
  useEffect(() => {
    changedSince(change).then(setStale).catch(() => setStale([]));
  }, [change]);
  const keys = Object.keys(change.op === 'delete' ? change.before ?? {} : change.payload).filter((k) => !HIDDEN.has(k));
  const thumb = (change.payload.thumb_path ?? change.before?.thumb_path) as string | undefined;
  const before = change.before ?? {};
  return (
    <div className="review-diff">
      {stale.length > 0 && (
        <div className="review-stale" role="status">
          <FiAlertTriangle /> Mục này đã được sửa sau khi gửi ({stale.map((k) => FIELD[k] ?? k).join(', ')}). Duyệt sẽ ghi đè bằng bản này.
        </div>
      )}
      {thumb && <img className="review-thumb" src={imageUrl(thumb)} alt="" loading="lazy" />}
      {keys.length === 0 && <p className="cell-muted">Không có nội dung hiển thị.</p>}
      {keys.map((k) => {
        const after = change.op === 'delete' ? undefined : change.payload[k];
        const was = before[k];
        if (change.op === 'update' && JSON.stringify(was ?? null) === JSON.stringify(after ?? null)) return null;
        return (
          <div className="review-field" key={k}>
            <div className="review-field-name">{FIELD[k] ?? k}</div>
            {change.op === 'update' && <div className="review-old">{show(was)}</div>}
            <div className={change.op === 'delete' ? 'review-old' : 'review-new'}>{show(change.op === 'delete' ? was : after)}</div>
          </div>
        );
      })}
    </div>
  );
};

export default ReviewDiff;
