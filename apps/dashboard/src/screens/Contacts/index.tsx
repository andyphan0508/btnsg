import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiArrowLeft, FiCopy, FiMail, FiPhone, FiSend, FiTrash2 } from 'react-icons/fi';
import { contactsApi, ContactsNotEnabledError, type ContactMessage, type ContactThread, type ThreadStatus } from '../../api/contactsApi';
import { useAuth } from '../../auth/AuthContext';
import EmptyState from '../../ui/EmptyState';
import LoadingState from '../../ui/LoadingState';
import { useDialog } from '../../ui/DialogProvider';

const MAX_REPLY = 2000;
const STATUS_LABEL: Record<ThreadStatus, string> = { moi: 'Mới', 'dang-xu-ly': 'Đang xử lý', xong: 'Đã xong' };
const STATUS_BADGE: Record<ThreadStatus, string> = { moi: 'badge-brand', 'dang-xu-ly': 'badge-blue', xong: 'badge-green' };
type Filter = 'all' | 'unread' | 'open' | 'done';
const FILTERS: [Filter, string][] = [['all', 'Tất cả'], ['unread', 'Chưa đọc'], ['open', 'Đang mở'], ['done', 'Đã xong']];
const KEY_LAST = 'btnsg-contact-last';
const KEY_FILTER = 'btnsg-contact-filter';

const store = {
  get: (k: string): string => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* bỏ qua */ } },
};

const rtf = new Intl.RelativeTimeFormat('vi-VN', { numeric: 'auto' });
const relTime = (iso: string): string => {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (Math.abs(mins) < 1) return 'vừa xong';
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  if (Math.abs(mins) < 1440) return rtf.format(Math.round(mins / 60), 'hour');
  if (Math.abs(mins) < 43200) return rtf.format(Math.round(mins / 1440), 'day');
  return new Date(iso).toLocaleDateString('vi-VN');
};
const fullTime = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

/** Phân loại chuỗi liên hệ: email / số điện thoại VN / khác. */
const parseContact = (raw: string): { email?: string; phone?: string } => {
  const s = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { email: s };
  const digits = s.replace(/[\s.\-()]/g, '');
  if (/^(\+84|84|0)\d{9,10}$/.test(digits)) return { phone: digits.startsWith('+84') ? '0' + digits.slice(3) : digits.startsWith('84') ? '0' + digits.slice(2) : digits };
  return {};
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
    <div className="page-head">
      <div>
        <span className="page-eyebrow">Điều hành</span>
        <h1 className="page-title">Liên hệ</h1>
        <p className="page-sub">Tin nhắn khách gửi từ website. Trả lời tại đây để khách thấy khi quay lại.</p>
      </div>
    </div>
  );

  if (notEnabled)
    return (
      <>{head}<EmptyState title="Chưa bật hộp thư liên hệ" hint="Chưa bật hộp thư liên hệ — hãy chạy migration supabase/migrations/0013_contact_usage.sql trong Supabase SQL Editor." /></>
    );
  if (loading) return <>{head}<LoadingState /></>;

  const ct = thread ? parseContact(thread.contact) : {};

  return (
    <>
      {head}
      {error && <div className="card" role="alert" style={{ color: 'var(--red)', marginBottom: 12 }}>{error}</div>}
      <div className={`contacts${thread ? ' is-open' : ''}`}>
        <aside className="contacts-list" aria-label="Danh sách cuộc trò chuyện">
          <div className="contacts-filters" role="group" aria-label="Lọc">
            {FILTERS.map(([f, label]) => (
              <button key={f} type="button" className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`} aria-pressed={filter === f} onClick={() => pickFilter(f)}>
                {label}
              </button>
            ))}
          </div>
          <input className="input" type="search" placeholder="Tìm theo tên, liên hệ…" aria-label="Tìm cuộc trò chuyện" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="contacts-items">
            {visible.map((t) => (
              <li key={t.id}>
                <button type="button" className={`contacts-row${t.id === openId ? ' active' : ''}${t.unreadAdmin ? ' unread' : ''}`} onClick={() => select(t.id)} aria-current={t.id === openId}>
                  <span className="contacts-row-top">
                    <span className="contacts-row-name">{t.unreadAdmin && <i className="contacts-dot" aria-label="Chưa đọc" />}{t.name || '(Không tên)'}</span>
                    <span className="cell-muted">{relTime(t.lastMessageAt)}</span>
                  </span>
                  <span className="contacts-row-top">
                    <span className="cell-muted contacts-row-contact">{t.contact}</span>
                    <span className={`badge ${STATUS_BADGE[t.status]}`}>{STATUS_LABEL[t.status]}</span>
                  </span>
                </button>
              </li>
            ))}
            {visible.length === 0 && <li><EmptyState title="Chưa có cuộc trò chuyện" hint={threads.length ? 'Không có kết quả khớp bộ lọc.' : undefined} /></li>}
          </ul>
        </aside>

        <section className="contacts-conv card" aria-label="Cuộc trò chuyện">
          {!thread ? (
            <EmptyState title="Chọn một cuộc trò chuyện" />
          ) : (
            <>
              <header className="contacts-conv-head">
                <button type="button" className="btn btn-ghost btn-sm contacts-back" onClick={back} aria-label="Quay lại danh sách"><FiArrowLeft /> Quay lại</button>
                <div className="contacts-conv-who">
                  <b>{thread.name || '(Không tên)'}</b>
                  <span className="cell-muted">{thread.contact}</span>
                </div>
                <div className="contacts-actions">
                  {ct.email && <a className="btn btn-outline btn-sm" href={`mailto:${ct.email}`}><FiMail /> Email</a>}
                  {ct.phone && (
                    <>
                      <a className="btn btn-outline btn-sm" href={`tel:${ct.phone}`}><FiPhone /> Gọi</a>
                      <a className="btn btn-outline btn-sm" href={`https://zalo.me/${ct.phone}`} target="_blank" rel="noreferrer">Zalo</a>
                    </>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(thread.contact)} aria-label="Sao chép thông tin liên hệ"><FiCopy /> Sao chép</button>
                  <select className="select" aria-label="Trạng thái" value={thread.status} onChange={(e) => void changeStatus(e.target.value as ThreadStatus)}>
                    {(Object.keys(STATUS_LABEL) as ThreadStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => void remove()} aria-label="Xóa cuộc trò chuyện"><FiTrash2 /> Xóa</button>
                </div>
              </header>

              <div className="contacts-msgs" aria-live="polite">
                {messages.map((m) => (
                  <div key={m.id} className={`contacts-msg ${m.sender}`}>
                    <div className="contacts-bubble">{m.body}</div>
                    <span className="cell-muted">{m.sender === 'admin' && m.author ? `${m.author} · ` : ''}{fullTime(m.createdAt)}</span>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <div className="contacts-reply">
                <textarea
                  className="textarea"
                  rows={3}
                  maxLength={MAX_REPLY}
                  placeholder="Viết câu trả lời… (Ctrl/Cmd + Enter để gửi)"
                  aria-label="Câu trả lời"
                  value={draft}
                  onChange={(e) => changeDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }}
                />
                <div className="contacts-reply-bar">
                  <span className="cell-muted">{draft.length}/{MAX_REPLY}</span>
                  <button type="button" className="btn btn-primary" disabled={sending || !draft.trim()} onClick={() => void send()}><FiSend /> {sending ? 'Đang gửi…' : 'Gửi'}</button>
                </div>
                <p className="cell-muted contacts-note">Khách thấy câu trả lời khi quay lại website (cùng trình duyệt). Nếu cần gấp, hãy gọi/nhắn qua thông tin liên hệ ở trên.</p>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
};

export default ContactsScreen;
