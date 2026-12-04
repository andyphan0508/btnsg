import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiChevronDown } from 'react-icons/fi';
import logoImg from '../../assets/logobtnsg.jpg';
import { useAuth } from '../../auth/AuthContext';
import type { NavCounts } from '../index';
import { ADVANCED_WEBSITE_PATH, canUse, homeFor, isNavActive, navGroups, type NavItem } from '../nav';

const OPEN_KEY = 'btnsg.nav.open';
const readOpen = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
};

const Count = ({ n, label }: { n: number; label: string }) =>
  n > 0 ? (
    <b className="sidebar-badge" aria-label={`${n} ${label}`}>
      {n > 99 ? '99+' : n}
    </b>
  ) : null;

const Sidebar = ({ counts }: { counts: NavCounts }) => {
  const { pathname, search } = useLocation();
  const { profile } = useAuth();
  const role = profile?.role;
  const advancedQuery = search.includes('nang-cao');
  const groups = navGroups(role);
  const active = (item: NavItem) => !advancedQuery && isNavActive(item, pathname);
  const inAdvanced = pathname.startsWith(ADVANCED_WEBSITE_PATH) && !groups.some((g) => g.items.some(active));
  // Ban chỉ có 1 nhóm (Đố KT, người viết) → hiện thẳng, không cần gập.
  const flat = groups.filter((g) => g.title).length <= 1;

  // Nhóm đã mở/gập được nhớ trên máy; vào trang thuộc nhóm đang gập thì tự mở nhóm đó.
  const [open, setOpen] = useState(readOpen);
  const activeGroup = groups.find((g) => g.items.some(active))?.title;
  useEffect(() => {
    if (activeGroup) setOpen((o) => (o[activeGroup] === true ? o : { ...o, [activeGroup]: true }));
  }, [activeGroup]);
  useEffect(() => {
    localStorage.setItem(OPEN_KEY, JSON.stringify(open));
  }, [open]);

  const badgeOf = (item: NavItem) =>
    item.badge === 'contacts' ? counts.contacts : item.badge === 'pending' ? counts.pending : 0;

  const renderLink = (item: NavItem) => (
    <Link
      key={item.to}
      to={item.to}
      className={`sidebar-link${active(item) ? ' active' : ''}`}
      aria-current={active(item) ? 'page' : undefined}
    >
      <item.icon />
      <span>{item.label}</span>
      <Count n={badgeOf(item)} label={item.badge === 'pending' ? 'bài chờ duyệt' : 'tin nhắn chưa đọc'} />
    </Link>
  );

  return (
    <aside className="sidebar">
      <Link to={homeFor(role)} className="sidebar-brand">
        <img src={logoImg} alt="Logo BTNSG" className="sidebar-logo" />
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-name">Ban Thanh Niên</div>
          <div className="sidebar-brand-sub">Dashboard</div>
        </div>
      </Link>
      <nav className="sidebar-nav">
        {groups.map((group) => {
          if (!group.title || flat) {
            return (
              <div key={group.title || 'start'} className="sidebar-group">
                {group.title && <div className="sidebar-section-label">{group.title}</div>}
                {group.items.map(renderLink)}
              </div>
            );
          }
          const isOpen = open[group.title] ?? !group.collapsed;
          const id = `nav-${group.title.replace(/\W+/g, '-')}`;
          const sum = group.items.reduce((n, item) => n + badgeOf(item), 0);
          return (
            <div key={group.title} className={`sidebar-group${isOpen ? '' : ' closed'}`}>
              <button
                type="button"
                className="sidebar-section-toggle"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setOpen((o) => ({ ...o, [group.title]: !isOpen }))}
              >
                <span>{group.title}</span>
                {!isOpen && <Count n={sum} label="mục cần xem" />}
                <FiChevronDown className="sidebar-chevron" aria-hidden />
              </button>
              <div id={id} className="sidebar-items">
                {group.items.map(renderLink)}
              </div>
            </div>
          );
        })}
      </nav>
      {canUse(role, 'site') && (
        <Link
          to={ADVANCED_WEBSITE_PATH}
          className={`sidebar-foot${inAdvanced ? ' active' : ''}`}
          title="Mọi phần chữ và ảnh của website, kể cả menu và thứ tự các khối"
        >
          Toàn bộ nội dung web (nâng cao)
        </Link>
      )}
    </aside>
  );
};

export default Sidebar;
