import type { RefObject } from 'react';
import { FiArrowLeft, FiCopy, FiMail, FiPhone, FiSend, FiTrash2 } from 'react-icons/fi';
import type { ContactMessage, ContactThread, ThreadStatus } from '../../../api/contactsApi';
import EmptyState from '../../../components/EmptyState';
import { MAX_REPLY, STATUS_LABEL, fullTime, parseContact } from '../contactModel';

type Props = {
  thread: ContactThread | null;
  messages: ContactMessage[];
  bottomRef: RefObject<HTMLDivElement>;
  draft: string;
  sending: boolean;
  onBack: () => void;
  onCopy: (text: string) => void;
  onStatus: (status: ThreadStatus) => void;
  onRemove: () => void;
  onDraft: (value: string) => void;
  onSend: () => void;
};

const ContactConversation = ({ thread, messages, bottomRef, draft, sending, onBack, onCopy, onStatus, onRemove, onDraft, onSend }: Props) => {
  if (!thread)
    return (
      <section className="contacts-conv card" aria-label="Cuộc trò chuyện">
        <EmptyState title="Chọn một cuộc trò chuyện" />
      </section>
    );
  const ct = parseContact(thread.contact);
  return (
    <section className="contacts-conv card" aria-label="Cuộc trò chuyện">
      <header className="contacts-conv-head">
        <button type="button" className="btn btn-ghost btn-sm contacts-back" onClick={onBack} aria-label="Quay lại danh sách"><FiArrowLeft /> Quay lại</button>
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
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onCopy(thread.contact)} aria-label="Sao chép thông tin liên hệ"><FiCopy /> Sao chép</button>
          <select className="select" aria-label="Trạng thái" value={thread.status} onChange={(e) => onStatus(e.target.value as ThreadStatus)}>
            {(Object.keys(STATUS_LABEL) as ThreadStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <button type="button" className="btn btn-danger btn-sm" onClick={onRemove} aria-label="Xóa cuộc trò chuyện"><FiTrash2 /> Xóa</button>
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
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSend(); } }}
        />
        <div className="contacts-reply-bar">
          <span className="cell-muted">{draft.length}/{MAX_REPLY}</span>
          <button type="button" className="btn btn-primary" disabled={sending || !draft.trim()} onClick={onSend}><FiSend /> {sending ? 'Đang gửi…' : 'Gửi'}</button>
        </div>
        <p className="cell-muted contacts-note">Khách thấy câu trả lời khi quay lại website (cùng trình duyệt). Nếu cần gấp, hãy gọi/nhắn qua thông tin liên hệ ở trên.</p>
      </div>
    </section>
  );
};

export default ContactConversation;
