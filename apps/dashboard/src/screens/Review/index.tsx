// Duyệt thay đổi: Trưởng ban xem từng yêu cầu của các ban → Duyệt (ghi lên web ngay) hoặc Trả lại kèm nhận xét.
// Các ban: xem yêu cầu của mình, đọc nhận xét, mở lại để sửa rồi gửi lại, hoặc rút yêu cầu.
import { useEffect, useMemo, useState } from 'react';
import { FiInbox } from 'react-icons/fi';
import { useAuth } from '../../auth/AuthContext';
import { useDialog } from '../../components/DialogProvider';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import FormError from '../../components/FormError';
import PageHeader from '../../components/PageHeader';
import { approveChange, cancelChange, listChanges, returnChange, type ChangeRequest } from '../../api/changeRequests';
import { OP_LABEL, areaOf, groupOf } from './reviewModel';
import ReviewItem from './components/ReviewItem';
import './review.css';

type Tab = 'open' | 'done';
const TABS: [Tab, string][] = [['open', 'Đang chờ'], ['done', 'Đã xử lý']];

const ReviewScreen = () => {
  const { profile } = useAuth();
  const { confirm, prompt, notify } = useDialog();
  const isLead = profile?.role === 'admin';
  const [tab, setTab] = useState<Tab>('open');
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
      <PageHeader
        title="Duyệt thay đổi"
        subtitle={isLead
              ? 'Thay đổi các ban gửi lên. Duyệt là cập nhật lên web ngay; Trả lại kèm nhận xét để ban điều chỉnh rồi gửi lại.'
              : 'Thay đổi bạn đã gửi. Trưởng ban duyệt xong mới lên web; bị trả lại thì đọc nhận xét, bấm "Mở để sửa" rồi gửi lại.'}
        actions={
          isLead && (
            <div className="segmented" role="group" aria-label="Lọc yêu cầu">
              {TABS.map(([key, label]) => (
                <button key={key} type="button" className={tab === key ? 'active' : undefined} onClick={() => setTab(key)}>
                  {label}
                </button>
              ))}
            </div>
          )
        }
      />

      <FormError message={error} />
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
          {groups.map((group) => (
            <ReviewItem
              key={group[0].id}
              group={group}
              isLead={isLead}
              busy={busy}
              expanded={openId === group[0].id}
              onToggle={() => setOpenId(openId === group[0].id ? null : group[0].id)}
              onApprove={() => approve(group)}
              onSendBack={() => sendBack(group)}
              onWithdraw={() => withdraw(group)}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

export default ReviewScreen;
