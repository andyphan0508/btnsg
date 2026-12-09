import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { contactsApi, ContactsNotEnabledError, type ContactMessage, type ContactThread, type ThreadStatus } from '../../api/contactsApi';
import { useAuth } from '../../auth/AuthContext';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import { useDialog } from '../../components/DialogProvider';
import PageHeader from '../../components/PageHeader';
import { FILTERS, type Filter } from './contactModel';
import ContactThreadList from './components/ContactThreadList';
import ContactConversation from './components/ContactConversation';

const KEY_LAST = 'btnsg-contact-last';
const KEY_FILTER = 'btnsg-contact-filter';

const store = {
  get: (k: string): string => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* bỏ qua */ } },
};

const ContactsScreen = () => {
  const { profile } = useAuth();
  const { confirm, notify } = useDialog();
  const [threads, setThreads] = useState<ContactThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [notEnabled, setNotEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(() => (FILTERS.some(([f]) => f === store.get(KEY_FILTER)) ? (store.get(KEY_FILTER) as Filter) : 'all'));
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string>(() => store.get(KEY_LAST));
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const openIdRef = useRef(openId);
  openIdRef.current = openId;

  const handleError = useCallback((e: unknown) => {
    if (e instanceof ContactsNotEnabledError) setNotEnabled(true);
    else setError(e instanceof Error ? e.message : String(e));
  }, []);

  const loadThreads = useCallback(async () => {
    try {
      setThreads(await contactsApi.listThreads());
      setError(null);
    } catch (e) { handleError(e); } finally { setLoading(false); }
  }, [handleError]);

  const loadMessages = useCallback(async (id: string) => {
    try {
      const list = await contactsApi.getMessages(id);
      if (openIdRef.current === id) setMessages((prev) => (prev.length === list.length && prev.at(-1)?.id === list.at(-1)?.id ? prev : list));
    } catch (e) { handleError(e); }
  }, [handleError]);

  // Tải + polling (chỉ khi tab đang hiện).
  useEffect(() => {
    void loadThreads();
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void loadThreads(); }, 30000);
    return () => window.clearInterval(t);
  }, [loadThreads]);

  const thread = threads.find((t) => t.id === openId) ?? null;
  const threadId = thread?.id ?? '';

  useEffect(() => {
    if (!threadId) { setMessages([]); return; }
    setMessages([]);
    setDraft(store.get(`btnsg-contact-draft:${threadId}`));
    void loadMessages(threadId);
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void loadMessages(threadId); }, 15000);
    return () => window.clearInterval(t);
  }, [threadId, loadMessages]);

  // Mở cuộc trò chuyện = đã đọc (cả khi khách nhắn thêm lúc đang mở).
  const unread = thread?.unreadAdmin ?? false;
  useEffect(() => {
    if (!threadId || !unread) return;
    setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, unreadAdmin: false } : t)));
    contactsApi.markRead(threadId).catch(handleError);
  }, [threadId, unread, handleError]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, threadId]);

  const select = (id: string) => { setOpenId(id); store.set(KEY_LAST, id); };
  const back = () => { setOpenId(''); store.set(KEY_LAST, ''); };
  const pickFilter = (f: Filter) => { setFilter(f); store.set(KEY_FILTER, f); };
  const changeDraft = (v: string) => { setDraft(v); store.set(`btnsg-contact-draft:${threadId}`, v); };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === 'unread' && !t.unreadAdmin) return false;
      if (filter === 'open' && t.status === 'xong') return false;
      if (filter === 'done' && t.status !== 'xong') return false;
      return !q || `${t.name} ${t.contact}`.toLowerCase().includes(q);
    });
  }, [threads, filter, query]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending || !threadId) return;
    setSending(true);
    try {
      await contactsApi.reply(threadId, body, profile?.fullName ?? 'Ban Điều Hành');
      store.set(`btnsg-contact-draft:${threadId}`, '');
      setDraft('');
      await Promise.all([loadMessages(threadId), loadThreads()]);
    } catch (e) { notify(e instanceof Error ? e.message : 'Không gửi được câu trả lời', 'error'); } finally { setSending(false); }
  };

  const changeStatus = async (status: ThreadStatus) => {
    if (!thread) return;
    setThreads((prev) => prev.map((t) => (t.id === thread.id ? { ...t, status } : t)));
    try { await contactsApi.setStatus(thread.id, status); } catch (e) { notify(e instanceof Error ? e.message : 'Không đổi được trạng thái', 'error'); void loadThreads(); }
  };

  const remove = async () => {
    if (!thread) return;
    const ok = await confirm({ title: 'Xóa cuộc trò chuyện', message: `Xóa toàn bộ tin nhắn với "${thread.name || thread.contact}"? Không thể hoàn tác.`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try {
      await contactsApi.deleteThread(thread.id);
      store.set(`btnsg-contact-draft:${thread.id}`, '');
      back();
      await loadThreads();
    } catch (e) { notify(e instanceof Error ? e.message : 'Không xóa được', 'error'); }
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => notify('Đã sao chép', 'ok'), () => notify('Không sao chép được', 'error'));
  };

  const head = (
    <PageHeader
      title="Tin nhắn"
      subtitle={"Khách nhắn qua nút \"Kết nối\" trên website. Trả lời ở đây, khách sẽ thấy khi quay lại web."}
    />
  );

  if (notEnabled)
    return (
      <>{head}<EmptyState title="Chưa bật hộp thư liên hệ" hint="Chưa bật hộp thư liên hệ — hãy chạy migration supabase/migrations/0013_contact_usage.sql trong Supabase SQL Editor." /></>
    );
  if (loading) return <>{head}<LoadingState /></>;

  return (
    <>
      {head}
      {error && <div className="card" role="alert" style={{ color: 'var(--red)', marginBottom: 12 }}>{error}</div>}
      <div className={`contacts${thread ? ' is-open' : ''}`}>
        <ContactThreadList
          threads={visible}
          hasAny={threads.length > 0}
          filter={filter}
          query={query}
          openId={openId}
          onFilter={pickFilter}
          onQuery={setQuery}
          onSelect={select}
        />
        <ContactConversation
          thread={thread}
          messages={messages}
          bottomRef={bottomRef}
          draft={draft}
          sending={sending}
          onBack={back}
          onCopy={copy}
          onStatus={(status) => void changeStatus(status)}
          onRemove={() => void remove()}
          onDraft={changeDraft}
          onSend={() => void send()}
        />
      </div>
    </>
  );
};

export default ContactsScreen;
