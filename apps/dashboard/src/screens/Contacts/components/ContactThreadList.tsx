import type { ContactThread } from '../../../api/contactsApi';
import EmptyState from '../../../components/EmptyState';
import { FILTERS, STATUS_BADGE, STATUS_LABEL, relTime, type Filter } from '../contactModel';

type Props = {
  threads: ContactThread[];
  hasAny: boolean;
  filter: Filter;
  query: string;
  openId: string;
  onFilter: (filter: Filter) => void;
  onQuery: (query: string) => void;
  onSelect: (id: string) => void;
};

const ContactThreadList = ({ threads, hasAny, filter, query, openId, onFilter, onQuery, onSelect }: Props) => (
  <aside className="contacts-list" aria-label="Danh sách cuộc trò chuyện">
    <div className="contacts-filters" role="group" aria-label="Lọc">
      {FILTERS.map(([f, label]) => (
        <button key={f} type="button" className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`} aria-pressed={filter === f} onClick={() => onFilter(f)}>
          {label}
        </button>
      ))}
    </div>
    <input className="input" type="search" placeholder="Tìm theo tên, liên hệ…" aria-label="Tìm cuộc trò chuyện" value={query} onChange={(e) => onQuery(e.target.value)} />
    <ul className="contacts-items">
      {threads.map((t) => (
        <li key={t.id}>
          <button type="button" className={`contacts-row${t.id === openId ? ' active' : ''}${t.unreadAdmin ? ' unread' : ''}`} onClick={() => onSelect(t.id)} aria-current={t.id === openId}>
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
      {threads.length === 0 && <li><EmptyState title="Chưa có cuộc trò chuyện" hint={hasAny ? 'Không có kết quả khớp bộ lọc.' : undefined} /></li>}
    </ul>
  </aside>
);

export default ContactThreadList;
