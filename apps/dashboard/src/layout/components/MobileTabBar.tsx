import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { IconType } from 'react-icons';
import {
  FiActivity,
  FiBarChart2,
  FiBell,
  FiBookOpen,
  FiMusic,
  FiCalendar,
  FiCheckSquare,
  FiClipboard,
  FiDollarSign,
  FiFileText,
  FiGlobe,
  FiGrid,
  FiHome,
  FiInfo,
  FiImage,
  FiLayers,
  FiLogOut,
  FiMail,
  FiMessageSquare,
  FiSend,
  FiTarget,
  FiUserCheck,
  FiUsers,
  FiVideo,
  FiX,
} from 'react-icons/fi';
import { PROFILE_ROLE_LABELS } from '@btnsg/shared';
import { useAuth } from '../../auth/AuthContext';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from '../../lib/features';

type TabItem = { to: string; label: string; icon: IconType };

/** 4 mục hay dùng nhất nằm trên thanh; phần còn lại nằm trong sheet "Thêm". */
const MAIN_TABS: TabItem[] = [
  { to: '/', label: 'Tổng quan', icon: FiHome },
  { to: '/thanh-vien', label: 'Thành viên', icon: FiUsers },
  { to: '/thu-chi', label: 'Thu chi', icon: FiDollarSign },
  { to: '/cong-viec', label: 'Công việc', icon: FiClipboard },
].filter((tab) => FINANCE_ENABLED || tab.to !== '/thu-chi');

/** Mục điều hành nội bộ — chỉ hiện khi INTERNAL_ENABLED. */
const INTERNAL_MORE: TabItem[] = [
  { to: '/diem-danh', label: 'Điểm danh', icon: FiCheckSquare },
  { to: '/lich-sinh-hoat', label: 'Lịch sinh hoạt', icon: FiCalendar },
  { to: '/thong-bao', label: 'Thông báo', icon: FiBell },
  { to: '/de-xuat', label: 'Đề xuất / Request', icon: FiMessageSquare },
  { to: '/ke-hoach', label: 'Kế hoạch', icon: FiTarget },
  { to: '/email-bdh', label: 'Email BĐH', icon: FiMail },
];

/** Bốn mục trên thanh dưới: Tin tức, Ảnh, Bài giảng, Thêm. */
const WEB_TABS: TabItem[] = [
  { to: '/dang-bai', label: 'Tin tức', icon: FiFileText },
  { to: '/khoanh-khac', label: 'Ảnh', icon: FiImage },
  { to: '/so-ghi-chep', label: 'Bài giảng', icon: FiBookOpen },
];

const POST_MORE: TabItem[] = [
  { to: '/tong-quan', label: 'Tổng quan', icon: FiBarChart2 },
  { to: '/lien-he', label: 'Liên hệ', icon: FiMessageSquare },
  { to: '/truy-cap', label: 'Truy cập', icon: FiActivity },
  { to: '/tinh-nguyen-bai', label: 'Tĩnh nguyện', icon: FiBookOpen },
  { to: '/video', label: 'Video', icon: FiVideo },
  { to: '/thong-bao-day', label: 'Thông báo đẩy', icon: FiSend },
];

const WORSHIP_MORE: TabItem[] = [{ to: '/chuong-trinh', label: 'Chương trình thờ phượng', icon: FiMusic }];

/** Tên khớp với tên trang trên website công khai (giống Sidebar). */
const PAGES_MORE: TabItem[] = [
  { to: '/website/home', label: 'Trang chủ', icon: FiHome },
  { to: '/website/about', label: 'Giới thiệu', icon: FiInfo },
  { to: '/trinh-dieu-chinh/chu-de', label: 'Chủ đề năm & bài hát', icon: FiMusic },
  { to: '/trinh-dieu-chinh/sinh-hoat', label: 'Sinh hoạt', icon: FiCalendar },
  { to: '/trang-hoat-dong', label: 'Trang hoạt động', icon: FiFileText },
  { to: '/trinh-dieu-chinh/muc-vu', label: 'Mục vụ', icon: FiLayers },
  { to: '/website/general', label: 'Liên hệ & thông tin chung', icon: FiMail },
  { to: '/website', label: 'Tất cả nội dung website', icon: FiGlobe },
];

const ADMIN_TABS: TabItem[] = [{ to: '/tai-khoan', label: 'Tài khoản', icon: FiUserCheck }];

type TabGroup = { title: string; items: TabItem[] };

const isInside = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/**
 * Thanh tab dưới cho màn hình nhỏ — thay cho sidebar.
 * Nút "Thêm" mở sheet chứa các mục còn lại + thông tin tài khoản.
 */
const MobileTabBar = () => {
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const location = useLocation();
  const { profile, isAdmin, isDemo, signOut } = useAuth();

  // Đổi trang thì đóng sheet
  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname]);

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

  const mainTabs = INTERNAL_ENABLED ? MAIN_TABS : WEB_TABS;
  const groups: TabGroup[] = [
    ...(INTERNAL_ENABLED ? [{ title: 'Điều hành', items: INTERNAL_MORE }] : []),
    // Chế độ nội bộ: Tin tức/Ảnh/Bài giảng không nằm trên thanh nên đưa vào sheet.
    { title: 'Đăng hàng tuần', items: INTERNAL_ENABLED ? [...WEB_TABS, ...POST_MORE] : POST_MORE },
    { title: 'Thờ phượng', items: WORSHIP_MORE },
    { title: 'Nội dung các trang', items: PAGES_MORE },
    ...(isAdmin ? [{ title: 'Quản trị', items: ADMIN_TABS }] : []),
  ];
  const isOnMoreScreen = groups.some((group) => group.items.some((item) => isInside(location.pathname, item.to)));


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
          <section key={group.title}>
            <div className="mtab-sheet-group">{group.title}</div>
            <div className="mtab-sheet-grid">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/website'}
                  className={({ isActive }) => `mtab-sheet-item${isActive ? ' active' : ''}`}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </section>
        ))}

        {!isDemo && (
          <button type="button" className="btn btn-outline mtab-signout" onClick={() => signOut()}>
            <FiLogOut /> Đăng xuất
          </button>
        )}
      </div>

      <nav className="mobile-tabbar" aria-label="Điều hướng dashboard">
        {mainTabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) => `mtab-item${isActive ? ' active' : ''}`}
          >
            <tab.icon className="mtab-icon" />
            <span>{tab.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`mtab-item mtab-more${sheetOpen || isOnMoreScreen ? ' active' : ''}`}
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
