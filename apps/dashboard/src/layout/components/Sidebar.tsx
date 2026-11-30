import { NavLink } from 'react-router-dom';
import logoImg from '../../assets/logobtnsg.jpg';
import { useAuth } from '../../auth/AuthContext';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from '../../lib/features';

type NavItem = {
  to: string;
  label: string;
  icon: JSX.Element;
};

const ICON_PROPS = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2 } as const;

const MAIN_NAV: NavItem[] = [
  {
    to: '/',
    label: 'Tổng quan',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    to: '/thanh-vien',
    label: 'Thành viên',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: '/diem-danh',
    label: 'Điểm danh',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    to: '/lich-sinh-hoat',
    label: 'Lịch sinh hoạt',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    to: '/chuong-trinh',
    label: 'Chương trình thờ phượng',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    ),
  },
];

const WORK_NAV: NavItem[] = [
  {
    to: '/cong-viec',
    label: 'Công việc',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
        <rect x="9" y="3" width="6" height="4" rx="1" />
        <path d="M9 14l2 2 4-4" />
      </svg>
    ),
  },
  {
    to: '/thong-bao',
    label: 'Thông báo',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
  {
    to: '/de-xuat',
    label: 'Đề xuất / Request',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <line x1="9" y1="9" x2="15" y2="9" />
        <line x1="9" y1="13" x2="13" y2="13" />
      </svg>
    ),
  },
  {
    to: '/thu-chi',
    label: 'Thu chi',
    icon: (
      <svg {...ICON_PROPS}>
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    to: '/ke-hoach',
    label: 'Kế hoạch',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
      </svg>
    ),
  },
  {
    to: '/so-ghi-chep',
    label: 'Bài giảng',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    to: '/email-bdh',
    label: 'Email BĐH',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M22 7l-10 6L2 7" />
      </svg>
    ),
  },
  {
    to: '/dang-bai',
    label: 'Tin tức',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V6" />
        <line x1="12" y1="7" x2="17" y2="7" />
        <line x1="12" y1="11" x2="17" y2="11" />
        <rect x="12" y="15" width="5" height="3" rx="0.5" />
      </svg>
    ),
  },
  {
    to: '/tinh-nguyen-bai',
    label: 'Tĩnh nguyện',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
        <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    to: '/video',
    label: 'Video',
    icon: (
      <svg {...ICON_PROPS}>
        <polygon points="23 7 16 12 23 17 23 7" />
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
      </svg>
    ),
  },
  {
    to: '/khoanh-khac',
    label: 'Ảnh – Khoảnh khắc',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    ),
  },
  {
    to: '/thong-bao-day',
    label: 'Thông báo đẩy',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
];

const SITE_NAV: NavItem[] = [
  {
    to: '/tong-quan',
    label: 'Tổng quan',
    icon: (
      <svg {...ICON_PROPS}>
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    to: '/lien-he',
    label: 'Liên hệ',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z" />
      </svg>
    ),
  },
  {
    to: '/truy-cap',
    label: 'Truy cập',
    icon: (
      <svg {...ICON_PROPS}>
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
];

const ALL_NAV = [...MAIN_NAV, ...WORK_NAV];
const pick = (paths: string[]) => paths.map((to) => ALL_NAV.find((item) => item.to === to)!);

/** Nhóm "Đăng hàng tuần" và "Thờ phượng" — dùng cho website, luôn hiện. */
const POST_NAV = pick(['/dang-bai', '/tinh-nguyen-bai', '/video', '/khoanh-khac', '/so-ghi-chep', '/thong-bao-day']);
const WORSHIP_NAV = pick(['/chuong-trinh']);
const WEB_PATHS = new Set([...SITE_NAV, ...POST_NAV, ...WORSHIP_NAV].map((item) => item.to));

/** Tên khớp với tên trang trên website công khai. */
const PAGES_NAV: NavItem[] = [
  {
    to: '/website/home',
    label: 'Trang chủ',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    to: '/website/about',
    label: 'Giới thiệu',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    ),
  },
  {
    to: '/trinh-dieu-chinh/chu-de',
    label: 'Chủ đề năm & bài hát',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    ),
  },
  {
    to: '/trinh-dieu-chinh/sinh-hoat',
    label: 'Sinh hoạt',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    to: '/trang-hoat-dong',
    label: 'Trang hoạt động',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="8" y1="13" x2="16" y2="13" />
        <line x1="8" y1="17" x2="14" y2="17" />
      </svg>
    ),
  },
  {
    to: '/trinh-dieu-chinh/muc-vu',
    label: 'Mục vụ',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="3" width="18" height="8" rx="1.5" />
        <rect x="3" y="14" width="8" height="7" rx="1.5" />
        <rect x="13" y="14" width="8" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    to: '/website/general',
    label: 'Liên hệ & thông tin chung',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M22 7l-10 6L2 7" />
      </svg>
    ),
  },
  {
    to: '/website',
    label: 'Tất cả nội dung website',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    ),
  },
];

const ADMIN_NAV: NavItem[] = [
  {
    to: '/tai-khoan',
    label: 'Tài khoản',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="8" r="4" />
        <path d="M20 21a8 8 0 0 0-16 0" />
        <path d="M19 8l1.5 1.5M22 6l-1.5.5" />
      </svg>
    ),
  },
];

const Sidebar = () => {
  const styles = createStyles();
  const { isAdmin } = useAuth();

  const renderLink = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.to === '/' || item.to === '/website'}
      className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src={logoImg} alt="Logo BTNSG" className="sidebar-logo" />
        <div style={styles.brandText}>
          <div className="sidebar-brand-name">Ban Thanh Niên</div>
          <div className="sidebar-brand-sub">Dashboard</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {INTERNAL_ENABLED && (
          <>
            <div className="sidebar-section-label">Cộng đồng</div>
            {MAIN_NAV.filter((item) => !WEB_PATHS.has(item.to)).map(renderLink)}
            <div className="sidebar-section-label">Điều hành</div>
            {WORK_NAV.filter((item) => !WEB_PATHS.has(item.to) && (FINANCE_ENABLED || item.to !== '/thu-chi')).map(renderLink)}
          </>
        )}
        <div className="sidebar-section-label">Website</div>
        {SITE_NAV.map(renderLink)}
        <div className="sidebar-section-label">Đăng hàng tuần</div>
        {POST_NAV.map(renderLink)}
        <div className="sidebar-section-label">Thờ phượng</div>
        {WORSHIP_NAV.map(renderLink)}
        <div className="sidebar-section-label">Nội dung các trang</div>
        {PAGES_NAV.map(renderLink)}
        {isAdmin && (
          <>
            <div className="sidebar-section-label">Quản trị</div>
            {ADMIN_NAV.map(renderLink)}
          </>
        )}
      </nav>
      <div className="sidebar-foot">HTTL Sài Gòn · Từ 1942</div>
    </aside>
  );
};

export default Sidebar;

const createStyles = () => {
  return {
    brandText: {
      display: 'flex',
      flexDirection: 'column' as const,
      gap: 2,
    },
  };
};
