// Một danh sách menu duy nhất cho Sidebar, thanh tab điện thoại và tiêu đề Topbar.
// Mỗi màn hình chỉ một tên: đổi ở đây là đổi khắp nơi.
import type { IconType } from 'react-icons';
import {
  FiBarChart2,
  FiBookOpen,
  FiCalendar,
  FiCheckSquare,
  FiClipboard,
  FiDollarSign,
  FiFeather,
  FiFileText,
  FiFlag,
  FiHome,
  FiImage,
  FiInfo,
  FiLayers,
  FiMail,
  FiMapPin,
  FiMessageCircle,
  FiMessageSquare,
  FiMonitor,
  FiMusic,
  FiSend,
  FiTarget,
  FiUserCheck,
  FiUsers,
  FiVideo,
  FiBell,
  FiGrid,
  FiHeart,
  FiAward,
} from 'react-icons/fi';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from '../lib/features';

export type NavItem = {
  to: string;
  label: string;
  icon: IconType;
  /** Route khác cũng tính là đang ở mục này (VD trang riêng hoạt động thuộc Sinh hoạt). */
  also?: string[];
  /** Hiện số tin nhắn chưa đọc. */
  badge?: 'contacts';
};
export type NavGroup = { title: string; items: NavItem[] };

export const HOME_PATH = INTERNAL_ENABLED ? '/' : '/bat-dau';

const START: NavItem = { to: '/bat-dau', label: 'Bắt đầu', icon: FiHome };

const INTERNAL_GROUPS: NavGroup[] = [
  {
    title: 'Cộng đồng',
    items: [
      { to: '/', label: 'Tổng quan nội bộ', icon: FiGrid },
      { to: '/thanh-vien', label: 'Thành viên', icon: FiUsers },
      { to: '/diem-danh', label: 'Điểm danh', icon: FiCheckSquare },
      { to: '/lich-sinh-hoat', label: 'Lịch sinh hoạt', icon: FiCalendar },
    ],
  },
  {
    title: 'Điều hành',
    items: [
      { to: '/cong-viec', label: 'Công việc', icon: FiClipboard },
      { to: '/thong-bao', label: 'Thông báo nội bộ', icon: FiBell },
      { to: '/de-xuat', label: 'Đề xuất', icon: FiMessageSquare },
      ...(FINANCE_ENABLED ? [{ to: '/thu-chi', label: 'Thu chi', icon: FiDollarSign }] : []),
      { to: '/ke-hoach', label: 'Kế hoạch', icon: FiTarget },
      { to: '/email-bdh', label: 'Email BĐH', icon: FiMail },
    ],
  },
];

const WEB_GROUPS: NavGroup[] = [
  {
    title: 'Đăng hằng tuần',
    items: [
      { to: '/dang-bai', label: 'Tin tức', icon: FiFileText },
      { to: '/tinh-nguyen-bai', label: 'Tĩnh nguyện', icon: FiFeather },
      { to: '/khoanh-khac', label: 'Ảnh', icon: FiImage },
      { to: '/so-ghi-chep', label: 'Bài giảng', icon: FiBookOpen },
      { to: '/video', label: 'Video', icon: FiVideo },
      { to: '/chuong-trinh', label: 'Chương trình tuần', icon: FiMusic },
      { to: '/thong-bao-day', label: 'Gửi thông báo', icon: FiSend },
      { to: '/do-kinh-thanh', label: 'Đố Kinh Thánh', icon: FiAward },
    ],
  },
  {
    title: 'Sửa trang web',
    items: [
      { to: '/website/home', label: 'Trang chủ', icon: FiMonitor },
      { to: '/website/about', label: 'Giới thiệu', icon: FiInfo },
      { to: '/trinh-dieu-chinh/chu-de', label: 'Chủ đề năm', icon: FiFlag },
      { to: '/trinh-dieu-chinh/sinh-hoat', label: 'Sinh hoạt', icon: FiCalendar, also: ['/trang-hoat-dong'] },
      { to: '/trinh-dieu-chinh/muc-vu', label: 'Mục vụ', icon: FiLayers },
      { to: '/website/general', label: 'Liên hệ & chân trang', icon: FiMapPin },
      { to: '/website/giving', label: 'Dâng hiến', icon: FiHeart },
    ],
  },
  {
    title: 'Hộp thư & số liệu',
    items: [
      { to: '/lien-he', label: 'Tin nhắn', icon: FiMessageCircle, badge: 'contacts' },
      { to: '/truy-cap', label: 'Số liệu', icon: FiBarChart2, also: ['/tong-quan'] },
    ],
  },
];

const ADMIN_GROUP: NavGroup = {
  title: 'Quản trị',
  items: [{ to: '/tai-khoan', label: 'Tài khoản', icon: FiUserCheck }],
};

/** Các nhóm menu theo thứ tự hiện. Nhóm đầu không có tiêu đề (mục "Bắt đầu"). */
export const navGroups = (isAdmin: boolean): NavGroup[] => [
  { title: '', items: [START] },
  ...(INTERNAL_ENABLED ? INTERNAL_GROUPS : []),
  ...WEB_GROUPS,
  ...(isAdmin ? [ADMIN_GROUP] : []),
];

/** Toàn bộ nội dung web (12 phần, có cả Cấu trúc web) — mục nâng cao, không nằm trong menu chính. */
export const ADVANCED_WEBSITE_PATH = '/website';

const inside = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

export const isNavActive = (item: NavItem, pathname: string) =>
  inside(pathname, item.to) || (item.also ?? []).some((to) => inside(pathname, to));

const ALL_ITEMS = [START, ...[...INTERNAL_GROUPS, ...WEB_GROUPS, ADMIN_GROUP].flatMap((g) => g.items)];
const byPath = (to: string) => ALL_ITEMS.find((item) => item.to === to)!;

/** 4 tab trên thanh dưới điện thoại (cộng nút "Thêm"). */
export const MOBILE_TABS: NavItem[] = (
  INTERNAL_ENABLED ? ['/', '/thanh-vien', '/cong-viec', '/lien-he'] : ['/bat-dau', '/dang-bai', '/khoanh-khac', '/lien-he']
).map(byPath);

/** Tên phụ cho màn hình con — phần đầu vẫn là tên mục menu. */
const SUB_TITLES: [string, string][] = [
  ['/chuong-trinh/moi', 'Chương trình tuần · Soạn mới'],
  ['/trang-hoat-dong', 'Sinh hoạt · Trang riêng từng hoạt động'],
  ['/tong-quan', 'Số liệu · Dung lượng'],
  ['/truy-cap', 'Số liệu · Lượt xem'],
];

/** Mục menu ứng với đường dẫn (không tính '/' — trang tổng quan nội bộ). */
export const findNavItem = (pathname: string) => ALL_ITEMS.find((it) => it.to !== '/' && inside(pathname, it.to));

const ADVANCED_TITLE = 'Toàn bộ nội dung web';

/**
 * Tiêu đề trên Topbar, lấy từ cùng danh sách menu. Chế độ nâng cao chỉ ghi tên chung (tab đang chọn hiện ngay
 * dưới) — không import SITE_PAGES để file mã chính không kéo theo cả nội dung website.
 */
export const pageTitle = (pathname: string, advanced = false): string => {
  if (advanced && inside(pathname, ADVANCED_WEBSITE_PATH)) return ADVANCED_TITLE;
  const sub = SUB_TITLES.find(([to]) => inside(pathname, to));
  if (sub) return sub[1];
  if (pathname.startsWith('/chuong-trinh/')) return 'Chương trình tuần · Sửa';
  const item = findNavItem(pathname) ?? (pathname === '/' ? byPath('/') : undefined);
  if (item) return item.label;
  if (inside(pathname, ADVANCED_WEBSITE_PATH)) return ADVANCED_TITLE;
  return 'Dashboard';
};
