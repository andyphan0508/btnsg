import { Link } from 'react-router-dom';
import { FiCheck, FiChevronDown, FiCornerUpLeft, FiEdit2, FiX } from 'react-icons/fi';
import type { ChangeRequest } from '../../../api/changeRequests';
import { OP_LABEL, STATUS, areaOf, editPath, when } from '../reviewModel';
import ReviewDiff from './ReviewDiff';

type Props = {
  group: ChangeRequest[];
  isLead: boolean;
  busy: string | null;
  expanded: boolean;
  onToggle: () => void;
  onApprove: () => void;
  onSendBack: () => void;
  onWithdraw: () => void;
};

/** Một yêu cầu (hoặc nhóm yêu cầu gộp) trong danh sách duyệt. */
const ReviewItem = ({ group, isLead, busy, expanded, onToggle, onApprove, onSendBack, onWithdraw }: Props) => {
  const c = group[0];
  const status = STATUS[c.status];
  return (
    <li className="card review-item">
      <div className="review-head">
        <div className="review-main">
          <div className="review-title">
            <span className={`badge ${status.cls}`}>{status.label}</span>
            <span className="review-kind">
              {OP_LABEL[c.op]} · {areaOf(c)}
              {group.length > 1 ? ` · ${group.length} mục` : ''}
            </span>
          </div>
          {c.summary && <div className="review-summary">{c.summary}</div>}
          <div className="cell-muted review-meta">
            {c.authorName || 'Thành viên'} · {when(c.updatedAt)}
            {c.reviewedBy && c.status !== 'pending' ? ` · ${c.reviewedBy} ${c.status === 'approved' ? 'duyệt' : 'trả lại'} ${when(c.reviewedAt)}` : ''}
          </div>
          {c.reviewNote && <div className="review-note">Nhận xét: {c.reviewNote}</div>}
        </div>
        <div className="review-actions">
          {isLead && c.status === 'pending' && (
            <>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={onApprove}>
                <FiCheck /> {busy === c.id ? 'Đang xử lý…' : group.length > 1 ? `Duyệt cả ${group.length}` : 'Duyệt'}
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy !== null} onClick={onSendBack}>
                <FiCornerUpLeft /> Trả lại
              </button>
            </>
          )}
          {!isLead && c.status !== 'approved' && (
            <>
              {c.op !== 'delete' && c.op !== 'send' && (
                <Link className="btn btn-outline btn-sm" to={editPath(c)}>
                  <FiEdit2 /> Mở để sửa
                </Link>
              )}
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy !== null} onClick={onWithdraw}>
                <FiX /> Rút lại
              </button>
            </>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={expanded} onClick={onToggle}>
            <FiChevronDown className={expanded ? 'review-caret open' : 'review-caret'} /> {expanded ? 'Thu gọn' : 'Xem thay đổi'}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="review-body">
          {group.map((g) => (
            <ReviewDiff key={g.id} change={g} />
          ))}
        </div>
      )}
    </li>
  );
};

export default ReviewItem;
