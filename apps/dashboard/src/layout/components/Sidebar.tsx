import { Link, useLocation } from 'react-router-dom';
import logoImg from '../../assets/logobtnsg.jpg';
import { ADVANCED_WEBSITE_PATH, HOME_PATH, isNavActive, navGroups, type NavItem } from '../nav';

type Props = { unread: number };

const Sidebar = ({ unread }: Props) => {
  const { pathname, search } = useLocation();
  const advancedQuery = search.includes('nang-cao');
  // Tài khoản (admin) mở từ Topbar — sidebar chỉ giữ các mục làm hằng tuần.
  const groups = navGroups(false);
  const active = (item: NavItem) => !advancedQuery && isNavActive(item, pathname);
  const inAdvanced = pathname.startsWith(ADVANCED_WEBSITE_PATH) && !groups.some((g) => g.items.some(active));

  const renderLink = (item: NavItem) => (
    <Link
      key={item.to}
      to={item.to}
      className={`sidebar-link${active(item) ? ' active' : ''}`}
      aria-current={active(item) ? 'page' : undefined}
    >
      <item.icon />
      <span>{item.label}</span>
      {item.badge === 'contacts' && unread > 0 && (
        <b className="sidebar-badge" aria-label={`${unread} tin nhắn chưa đọc`}>
          {unread > 99 ? '99+' : unread}
        </b>
      )}
    </Link>
  );

  return (
    <aside className="sidebar">
      <Link to={HOME_PATH} className="sidebar-brand">
        <img src={logoImg} alt="Logo BTNSG" className="sidebar-logo" />
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-name">Ban Thanh Niên</div>
          <div className="sidebar-brand-sub">Dashboard</div>
        </div>
      </Link>
      <nav className="sidebar-nav">
        {groups.map((group) => (
          <div key={group.title || 'start'} className="sidebar-group">
            {group.title && <div className="sidebar-section-label">{group.title}</div>}
            {group.items.map(renderLink)}
          </div>
        ))}
      </nav>
      <Link
        to={ADVANCED_WEBSITE_PATH}
        className={`sidebar-foot${inAdvanced ? ' active' : ''}`}
        title="Mọi phần chữ và ảnh của website, kể cả menu và thứ tự các khối"
      >
        Toàn bộ nội dung web (nâng cao)
      </Link>
    </aside>
  );
};

export default Sidebar;
