import { useEffect, useState } from 'react';
import { countSubscribers, fetchPushLog, isPushConfigured, sendPushMessage, type PushMessageLog, type PushSendResult } from '../../api/pushApi';
import LoadingState from '../../components/LoadingState';
import { useDialog } from '../../components/DialogProvider';
import { reviewMode, submitChange } from '../../api/changeRequests';
import PageHeader from '../../components/PageHeader';
import PushComposeCard, { type PushDraft } from './components/PushComposeCard';
import {
  PushConfigWarning,
  PushLogCard,
  PushPreviewCard,
  PushStatsCard,
  PushTemplatesCard,
  type PushTemplate,
} from './components/PushInfoCards';

const EMPTY_TEXT = { title: '', body: '' };

const PushNotifyScreen = () => {
  const { confirm, notify } = useDialog();
  // 1. State
  const [draft, setDraft] = useState<PushDraft>({ title: '', body: '', url: '/tin-tuc' });
  const { title, body, url } = draft;
  const patchDraft = (patch: Partial<PushDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const [subscriberCount, setSubscriberCount] = useState<number | null>(null);
  const [log, setLog] = useState<PushMessageLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendResult, setSendResult] = useState<PushSendResult | null>(null);

  // 2. API calls
  const loadOverview = async (): Promise<void> => {
    try {
      setIsLoading(true);
      const [count, history] = await Promise.all([countSubscribers(), fetchPushLog()]);
      setSubscriberCount(count);
      setLog(history);
    } catch {
      // Chưa chạy migration hoặc chưa cấu hình — màn hình vẫn dùng được để soạn.
      setSubscriberCount(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (): Promise<void> => {
    if (!title.trim() || !body.trim()) {
      setSendError('Vui lòng nhập tiêu đề và nội dung thông báo.');
      return;
    }
    const confirmed = await confirm({
      title: 'Gửi thông báo đẩy',
      message: `Gửi thông báo này tới ${subscriberCount ?? 'tất cả'} thiết bị đã đăng ký?\n\n${title}\n${body}`,
      confirmLabel: 'Gửi thông báo',
    });
    if (!confirmed) return;

    try {
      setIsSending(true);
      setSendError(null);
      setSendResult(null);
      const message = { title: title.trim(), body: body.trim(), url: url.trim() };
      // BĐH: thông báo đẩy cũng chờ Trưởng ban duyệt — duyệt xong mới gửi tới mọi thiết bị.
      if (reviewMode()) {
        await submitChange('push', 'send', '', message, message.title);
        notify('Đã gửi — thông báo sẽ được đẩy sau khi Trưởng ban duyệt.');
        patchDraft(EMPTY_TEXT);
        return;
      }
      const result = await sendPushMessage(message);
      setSendResult(result);
      patchDraft(EMPTY_TEXT);
      await loadOverview();
    } catch (error) {
      setSendError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSending(false);
    }
  };

  // 3. Effects
  useEffect(() => {
    loadOverview();
  }, []);

  // Đếm số thông báo đã gửi trong hôm nay để nhắc tần suất.
  const todayKey = new Date().toDateString();
  const sentToday = log.filter((item) => new Date(item.createdAt).toDateString() === todayKey).length;

  // 4. Handlers
  const applyTemplate = ({ title, body, url }: PushTemplate) => setDraft({ title, body, url });

  // 5. Render
  if (isLoading) return <LoadingState />;

  return (
    <div>
      <PageHeader
        title="Gửi thông báo"
        subtitle={"Thông báo hiện trên điện thoại / máy tính của những bạn đã bấm \"Nhận thông báo\" trên website."}
      />

      {!isPushConfigured && <PushConfigWarning />}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <PushStatsCard count={subscriberCount} sentToday={sentToday} />
          <PushTemplatesCard onApply={applyTemplate} />
          <PushComposeCard
            draft={draft}
            error={sendError}
            result={sendResult}
            sending={isSending}
            subscriberCount={subscriberCount}
            onChange={patchDraft}
            onSend={handleSend}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <PushPreviewCard title={title} body={body} />
          <PushLogCard log={log} />
        </div>
      </div>
    </div>
  );
};

export default PushNotifyScreen;
