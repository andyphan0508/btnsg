import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiChevronDown, FiChevronLeft, FiChevronRight, FiLogOut, FiSliders } from 'react-icons/fi';
import { PROFILE_ROLE_LABELS } from '@btnsg/shared';
import logoImg from '../../assets/logobtnsg.jpg';
import { useAuth } from '../../auth/AuthContext';
import type { NavCounts } from '../index';
import { ADVANCED_WEBSITE_PATH, canUse, homeFor, isNavActive, navGroups, type NavItem } from '../nav';

const OPEN_KEY = 'btnsg.nav.open';
const MINI_KEY = 'btnsg.nav.mini';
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
  const { profile, isDemo, signOut } = useAuth();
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

  // Thu gọn chỉ còn icon: đặt cờ trên <html> để CSS đổi bề rộng cả sidebar lẫn lề nội dung.
  const [mini, setMini] = useState(() => localStorage.getItem(MINI_KEY) === '1');
  useLayoutEffect(() => {
    if (mini) document.documentElement.dataset.nav = 'mini';
    else delete document.documentElement.dataset.nav;
    localStorage.setItem(MINI_KEY, mini ? '1' : '0');
  }, [mini]);

  const badgeOf = (item: NavItem) =>
    item.badge === 'contacts' ? counts.contacts : item.badge === 'pending' ? counts.pending : 0;

  const renderLink = (item: NavItem) => (
    <Link
      key={item.to}
      to={item.to}
      className={`sidebar-link${active(item) ? ' active' : ''}`}
      aria-current={active(item) ? 'page' : undefined}
      title={mini ? item.label : undefined}
    >
      <span className="sidebar-tile" aria-hidden>
        <item.icon />
      </span>
      <span>{item.label}</span>
      <Count n={badgeOf(item)} label={item.badge === 'pending' ? 'thay đổi chờ duyệt' : 'tin nhắn chưa đọc'} />
    </Link>
  );

  return (
    <aside className="sidebar">
      <button
        type="button"
        className="sidebar-collapse"
        onClick={() => setMini((m) => !m)}
        aria-label={mini ? 'Mở rộng menu' : 'Thu gọn menu (chỉ hiện icon)'}
        title={mini ? 'Mở rộng menu' : 'Thu gọn menu'}
        aria-expanded={!mini}
      >
        {mini ? <FiChevronRight /> : <FiChevronLeft />}
      </button>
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
      <div className="sidebar-foot">
        {canUse(role, 'site') && (
          <Link
            to={ADVANCED_WEBSITE_PATH}
            className={`sidebar-link${inAdvanced ? ' active' : ''}`}
            aria-current={inAdvanced ? 'page' : undefined}
            title="Mọi phần chữ và ảnh của website, kể cả menu và thứ tự các khối"
          >
            <span className="sidebar-tile" aria-hidden>
              <FiSliders />
            </span>
            <span>Toàn bộ nội dung web</span>
          </Link>
        )}
        {profile && (
          <div className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden>
              {(profile.fullName.trim()[0] ?? '?').toUpperCase()}
            </span>
            <span className="sidebar-user-text">
              <span className="sidebar-user-name">{profile.fullName}</span>
              <span className="sidebar-user-role">{isDemo ? 'Demo' : PROFILE_ROLE_LABELS[profile.role]}</span>
            </span>
            {!isDemo && (
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => signOut()} title="Đăng xuất" aria-label="Đăng xuất">
                <FiLogOut />
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
