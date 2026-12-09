// Duyệt thay đổi: Trưởng ban xem từng yêu cầu của các ban → Duyệt (ghi lên web ngay) hoặc Trả lại kèm nhận xét.
// Các ban: xem yêu cầu của mình, đọc nhận xét, mở lại để sửa rồi gửi lại, hoặc rút yêu cầu.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiCheck, FiChevronDown, FiCornerUpLeft, FiEdit2, FiInbox, FiX } from 'react-icons/fi';
import { useAuth } from '../../auth/AuthContext';
import { useDialog } from '../../components/DialogProvider';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import { imageUrl } from '../../lib/images';
import {
  approveChange,
  cancelChange,
  changedSince,
  listChanges,
  returnChange,
  type ChangeRequest,
} from '../../api/changeRequests';
import './review.css';

type Json = Record<string, unknown>;

const OP_LABEL: Record<ChangeRequest['op'], string> = { insert: 'Thêm mới', update: 'Sửa', delete: 'Xoá', send: 'Gửi thông báo' };
const STATUS: Record<ChangeRequest['status'], { label: string; cls: string }> = {
  pending: { label: 'Chờ duyệt', cls: 'badge-amber' },
  returned: { label: 'Bị trả lại', cls: 'badge-red' },
  approved: { label: 'Đã duyệt', cls: 'badge-green' },
};
const FIELD: Record<string, string> = {
  title: 'Tiêu đề',
  content: 'Nội dung',
  description: 'Mô tả',
  cover: 'Ảnh bìa',
  date: 'Ngày',
  published: 'Công khai',
  category: 'Chuyên mục',
  tags: 'Tag',
  scripture: 'Câu Kinh Thánh',
  images: 'Ảnh trong bài',
  album: 'Album',
  caption: 'Chú thích',
  taken_on: 'Ngày chụp',
  program_title: 'Chương trình',
  body: 'Nội dung',
  url: 'Liên kết',
  speaker: 'Người giảng',
  audio_url: 'File ghi âm',
  videos: 'Danh sách video',
};
const HIDDEN = new Set(['id', 'created_at', 'updated_at', 'author_id', 'author_name', 'path', 'thumb_path', 'width', 'height', 'bytes', 'program_id']);

/** Tên phần nội dung: Tin tức / Tĩnh nguyện / Ảnh / … */
const areaOf = (c: ChangeRequest): string => {
  const row = { ...(c.before ?? {}), ...c.payload } as Json;
  if (c.table === 'posts') return row.category === 'tinh-nguyen' ? 'Tĩnh nguyện' : 'Tin tức';
  if (c.table === 'moments') return 'Ảnh';
  if (c.table === 'notes') return 'Bài giảng';
  if (c.table === 'programs') return 'Chương trình tuần';
  if (c.table === 'push') return 'Thông báo đẩy';
  return 'videos' in c.payload ? 'Video' : 'Trang web';
};

/** Nơi người gửi mở lại để sửa. */
const editPath = (c: ChangeRequest): string => {
  const row = { ...(c.before ?? {}), ...c.payload } as Json;
  if (c.table === 'posts') return row.category === 'tinh-nguyen' ? '/tinh-nguyen-bai' : '/dang-bai';
  if (c.table === 'moments') return '/khoanh-khac';
  if (c.table === 'notes') return '/so-ghi-chep';
  if (c.table === 'programs') return c.op === 'delete' ? '/chuong-trinh' : `/chuong-trinh/${c.rowId}`;
  if (c.table === 'push') return '/thong-bao-day';
  return 'videos' in c.payload ? '/video' : '/website';
};

const show = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (typeof value === 'string') {
    const text = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return text.length > 400 ? `${text.slice(0, 400)}…` : text || '—';
  }
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === 'string')) return value.join(', ') || '—';
    const titles = value.map((v) => (v as Json)?.title ?? (v as Json)?.name).filter(Boolean);
    return titles.length ? `${value.length} mục: ${titles.join(' · ')}` : `${value.length} mục`;
  }
  const json = JSON.stringify(value);
  return json.length > 400 ? `${json.slice(0, 400)}…` : json;
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

/** Gộp các yêu cầu liền nhau cùng người, cùng loại (VD tải 30 ảnh) để duyệt một lần. */
const groupOf = (list: ChangeRequest[]): ChangeRequest[][] => {
  const groups: ChangeRequest[][] = [];
  for (const c of list) {
    const last = groups[groups.length - 1]?.[0];
    const near = last && Math.abs(Date.parse(c.createdAt) - Date.parse(groups[groups.length - 1].slice(-1)[0].createdAt)) < 30 * 60_000;
    if (last && near && c.table === 'moments' && last.table === c.table && last.op === c.op && last.authorId === c.authorId) {
      groups[groups.length - 1].push(c);
    } else groups.push([c]);
  }
  return groups;
};

const Diff = ({ change }: { change: ChangeRequest }) => {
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

const ReviewScreen = () => {
  const { profile } = useAuth();
  const { confirm, prompt, notify } = useDialog();
  const isLead = profile?.role === 'admin';
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const [items, setItems] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setItems(await listChanges(isLead ? tab : 'mine'));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [tab, isLead]);

  const groups = useMemo(() => groupOf(items), [items]);

  const run = async (key: string, task: () => Promise<void>, done: string) => {
    try {
      setBusy(key);
      await task();
      notify(done);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), 'error');
      await load();
    } finally {
      setBusy(null);
    }
  };

  const approve = async (group: ChangeRequest[]) => {
    const first = group[0];
    const ok = await confirm({
      title: group.length > 1 ? `Duyệt ${group.length} thay đổi` : 'Duyệt thay đổi',
      message: `${OP_LABEL[first.op]} · ${areaOf(first)}${first.summary ? ` — "${first.summary}"` : ''}\nGửi bởi ${first.authorName || 'thành viên'}. Duyệt là cập nhật lên web ngay.`,
      confirmLabel: 'Duyệt',
    });
    if (!ok) return;
    await run(first.id, async () => {
      for (const c of group) await approveChange(c);
    }, group.length > 1 ? `Đã duyệt ${group.length} thay đổi.` : 'Đã duyệt — web đã cập nhật.');
  };

  const sendBack = async (group: ChangeRequest[]) => {
    const first = group[0];
    const note = await prompt({
      title: 'Trả lại để điều chỉnh',
      message: `${OP_LABEL[first.op]} · ${areaOf(first)}${first.summary ? ` — "${first.summary}"` : ''} (${first.authorName || 'thành viên'})`,
      label: 'Nhận xét cho ban (cần sửa gì?)',
      placeholder: 'VD: Đổi ảnh bìa, sửa lại câu Kinh Thánh',
      confirmLabel: 'Trả lại',
    });
    if (note === null) return;
    if (!note.trim()) {
      notify('Hãy ghi nhận xét để ban biết cần sửa gì.', 'error');
      return;
    }
    await run(first.id, async () => {
      for (const c of group) await returnChange(c, note);
    }, 'Đã trả lại kèm nhận xét.');
  };

  const withdraw = async (group: ChangeRequest[]) => {
    const c = group[0];
    const ok = await confirm({
      title: 'Rút yêu cầu',
      message: `Rút "${c.summary || areaOf(c)}"${group.length > 1 ? ` (${group.length} mục)` : ''}? Thay đổi này sẽ không được gửi duyệt nữa.`,
      confirmLabel: 'Rút yêu cầu',
      danger: true,
    });
    if (ok) await run(c.id, async () => {
      for (const g of group) await cancelChange(g.id);
    }, 'Đã rút yêu cầu.');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Duyệt thay đổi</h2>
          <p className="page-sub">
            {isLead
              ? 'Thay đổi các ban gửi lên. Duyệt là cập nhật lên web ngay; Trả lại kèm nhận xét để ban điều chỉnh rồi gửi lại.'
              : 'Thay đổi bạn đã gửi. Trưởng ban duyệt xong mới lên web; bị trả lại thì đọc nhận xét, bấm "Mở để sửa" rồi gửi lại.'}
          </p>
        </div>
        {isLead && (
          <div className="segmented" role="group" aria-label="Lọc yêu cầu">
            <button type="button" className={tab === 'open' ? 'active' : undefined} onClick={() => setTab('open')}>
              Đang chờ
            </button>
            <button type="button" className={tab === 'done' ? 'active' : undefined} onClick={() => setTab('done')}>
              Đã xử lý
            </button>
          </div>
        )}
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? (
        <LoadingState label="Đang tải…" />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<FiInbox />}
          title={isLead ? (tab === 'open' ? 'Không có thay đổi nào chờ duyệt' : 'Chưa xử lý yêu cầu nào') : 'Bạn chưa gửi thay đổi nào'}
          hint={isLead ? undefined : 'Mỗi lần bấm Lưu / Gửi duyệt ở các mục nội dung sẽ hiện ở đây.'}
        />
      ) : (
        <ul className="review-list">
          {groups.map((group) => {
            const c = group[0];
            const status = STATUS[c.status];
            const expanded = openId === c.id;
            return (
              <li key={c.id} className="card review-item">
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
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => approve(group)}>
                          <FiCheck /> {busy === c.id ? 'Đang xử lý…' : group.length > 1 ? `Duyệt cả ${group.length}` : 'Duyệt'}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => sendBack(group)}>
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
                        <button type="button" className="btn btn-ghost btn-sm" disabled={busy !== null} onClick={() => withdraw(group)}>
                          <FiX /> Rút lại
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-expanded={expanded}
                      onClick={() => setOpenId(expanded ? null : c.id)}
                    >
                      <FiChevronDown className={expanded ? 'review-caret open' : 'review-caret'} /> {expanded ? 'Thu gọn' : 'Xem thay đổi'}
                    </button>
                  </div>
                </div>
                {expanded && (
                  <div className="review-body">
                    {group.map((g) => (
                      <Diff key={g.id} change={g} />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ReviewScreen;
