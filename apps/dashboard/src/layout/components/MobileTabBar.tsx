import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiGlobe, FiGrid, FiLogOut, FiX } from 'react-icons/fi';
import { PROFILE_ROLE_LABELS } from '@btnsg/shared';
import { useAuth } from '../../auth/AuthContext';
import type { NavCounts } from '../index';
import { ADVANCED_WEBSITE_PATH, canUse, isNavActive, mobileTabs, navGroups, type NavItem } from '../nav';

type Props = { counts: NavCounts };

const Badge = ({ count, label }: { count: number; label: string }) =>
  count > 0 ? (
    <b className="mtab-badge" aria-label={`${count} ${label}`}>
      {count > 99 ? '99+' : count}
    </b>
  ) : null;

/**
 * Thanh tab dưới cho màn hình nhỏ — thay cho sidebar. 4 tab hay dùng + nút "Thêm"
 * mở sheet chứa các mục còn lại (chia nhóm giống sidebar) và thông tin tài khoản.
 */
const MobileTabBar = ({ counts }: Props) => {
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const { pathname } = useLocation();
  const { profile, isDemo, signOut } = useAuth();
  const role = profile?.role;
  const tabs = mobileTabs(role);

  // Đổi trang thì đóng sheet
  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  const onTab = new Set(tabs.map((tab) => tab.to));
  const groups = navGroups(role)
    .map((group) => ({ ...group, items: group.items.filter((item) => !onTab.has(item.to)) }))
    .filter((group) => group.items.length > 0);
  const tabActive = tabs.some((tab) => isNavActive(tab, pathname));

  const badge = (item: NavItem) =>
    item.badge === 'contacts' ? (
      <Badge count={counts.contacts} label="tin nhắn chưa đọc" />
    ) : item.badge === 'pending' ? (
      <Badge count={counts.pending} label="thay đổi chờ duyệt" />
    ) : null;

  const sheetItem = (item: NavItem) => (
    <Link
      key={item.to}
      to={item.to}
      className={`mtab-sheet-item${isNavActive(item, pathname) ? ' active' : ''}`}
    >
      <item.icon />
      <span>{item.label}</span>
      {badge(item)}
    </Link>
  );

  return (
    <>
      {sheetOpen && <div className="mtab-backdrop" onClick={() => setSheetOpen(false)} />}

      <div className={`mtab-sheet${sheetOpen ? ' open' : ''}`} role="dialog" aria-hidden={!sheetOpen}>
        <div className="mtab-sheet-handle" />
        <div className="mtab-sheet-head">
          <div>
            <div className="mtab-sheet-title">{profile?.fullName ?? 'Ban Điều Hành'}</div>
            <div className="mtab-sheet-sub">
              {isDemo ? 'Chế độ demo' : profile ? PROFILE_ROLE_LABELS[profile.role] : ''}
            </div>
          </div>
          <button
            type="button"
            className="mtab-sheet-close"
            onClick={() => setSheetOpen(false)}
            aria-label="Đóng"
          >
            <FiX size={18} />
          </button>
        </div>

        {groups.map((group) => (
          <section key={group.title || 'start'}>
            {group.title && <div className="mtab-sheet-group">{group.title}</div>}
            <div className="mtab-sheet-grid">{group.items.map(sheetItem)}</div>
          </section>
        ))}

        {canUse(role, 'site') && (
          <Link to={ADVANCED_WEBSITE_PATH} className="mtab-sheet-advanced">
            <FiGlobe /> Toàn bộ nội dung web (nâng cao)
          </Link>
        )}

        {!isDemo && (
          <button type="button" className="btn btn-outline mtab-signout" onClick={() => signOut()}>
            <FiLogOut /> Đăng xuất
          </button>
        )}
      </div>

      <nav className="mobile-tabbar" aria-label="Điều hướng dashboard">
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={`mtab-item${isNavActive(tab, pathname) ? ' active' : ''}`}
            aria-current={isNavActive(tab, pathname) ? 'page' : undefined}
          >
            <span className="mtab-icon-wrap">
              <tab.icon className="mtab-icon" />
              {badge(tab)}
            </span>
            <span>{tab.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className={`mtab-item mtab-more${sheetOpen || !tabActive ? ' active' : ''}`}
          onClick={() => setSheetOpen((open) => !open)}
          aria-expanded={sheetOpen}
        >
          <FiGrid className="mtab-icon" />
          <span>Thêm</span>
        </button>
      </nav>
    </>
  );
};

export default MobileTabBar;
