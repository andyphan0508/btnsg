// Một danh sách menu duy nhất cho Sidebar, thanh tab điện thoại và tiêu đề Topbar.
// Mỗi màn hình chỉ một tên: đổi ở đây là đổi khắp nơi.
import type { IconType } from 'react-icons';
import {
  FiBarChart2,
  FiBookOpen,
  FiCalendar,
  FiCheckCircle,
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
  FiUserPlus,
  FiUsers,
  FiVideo,
  FiBell,
  FiGrid,
  FiHeart,
  FiAward,
  FiList,
  FiSliders,
} from 'react-icons/fi';
import type { ProfileRole } from '@btnsg/shared';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from '../lib/features';

/**
 * Khu vực quyền: mỗi mục menu thuộc 1 khu vực, mỗi vai trò được vào một số khu vực (ROLE_AREAS).
 * Menu, thanh tab điện thoại, trang mặc định và chặn đường dẫn đều đọc từ đây.
 */
export type Area = 'start' | 'news' | 'media' | 'content' | 'site' | 'inbox' | 'quiz' | 'review' | 'admin' | 'internal';

// news: Tin tức + Tĩnh nguyện · media: Ảnh + Video · content: Bài giảng, Chương trình, Gửi thông báo
// review: Duyệt thay đổi (Trưởng ban duyệt; các ban xem yêu cầu của mình). Đố KT không qua duyệt.
export const ROLE_AREAS: Record<ProfileRole, Area[]> = {
  admin: ['start', 'news', 'media', 'content', 'site', 'inbox', 'quiz', 'review', 'admin', 'internal'],
  bdh: ['start', 'news', 'media', 'content', 'site', 'inbox', 'quiz', 'review', 'internal'],
  linhvu: ['news', 'review'],
  truyenthong: ['news', 'media', 'review'],
  quiz: ['quiz'],
};
export const canUse = (role: ProfileRole | undefined, area: Area) => Boolean(role && ROLE_AREAS[role]?.includes(area));

export type NavItem = {
  to: string;
  label: string;
  icon: IconType;
  area: Area;
  /** Route khác cũng tính là đang ở mục này (VD trang riêng hoạt động thuộc Sinh hoạt). */
  also?: string[];
  /** Hiện số: tin nhắn chưa đọc / thay đổi chờ duyệt (Trưởng ban) hoặc bị trả lại (các ban). */
  badge?: 'contacts' | 'pending';
  /** Chỉ sáng khi đúng đường dẫn này (không tính trang con) — VD "Bộ đề" không sáng khi ở "Kết quả". */
  exact?: boolean;
};
/** collapsed: nhóm gập mặc định (mở khi đang ở trong nhóm hoặc người dùng đã mở). */
export type NavGroup = { title: string; items: NavItem[]; collapsed?: boolean };

export const HOME_PATH = INTERNAL_ENABLED ? '/' : '/bat-dau';

const START: NavItem = { to: '/bat-dau', label: 'Bắt đầu', icon: FiHome, area: 'start' };

const INTERNAL_GROUPS: NavGroup[] = [
  {
    title: 'Cộng đồng',
    items: [
      { to: '/', label: 'Tổng quan nội bộ', icon: FiGrid, area: 'internal' },
      { to: '/thanh-vien', label: 'Thành viên', icon: FiUsers, area: 'internal' },
      { to: '/diem-danh', label: 'Điểm danh', icon: FiCheckSquare, area: 'internal' },
      { to: '/lich-sinh-hoat', label: 'Lịch sinh hoạt', icon: FiCalendar, area: 'internal' },
    ],
  },
  {
    title: 'Điều hành',
    items: [
      { to: '/cong-viec', label: 'Công việc', icon: FiClipboard, area: 'internal' },
      { to: '/thong-bao', label: 'Thông báo nội bộ', icon: FiBell, area: 'internal' },
      { to: '/de-xuat', label: 'Đề xuất', icon: FiMessageSquare, area: 'internal' },
      ...(FINANCE_ENABLED ? [{ to: '/thu-chi', label: 'Thu chi', icon: FiDollarSign, area: 'internal' as Area }] : []),
      { to: '/ke-hoach', label: 'Kế hoạch', icon: FiTarget, area: 'internal' },
      { to: '/email-bdh', label: 'Email BĐH', icon: FiMail, area: 'internal' },
    ],
  },
];

const WEB_GROUPS: NavGroup[] = [
  {
    title: 'Đăng nội dung',
    items: [
      { to: '/dang-bai', label: 'Tin tức', icon: FiFileText, area: 'news' },
      { to: '/tinh-nguyen-bai', label: 'Tĩnh nguyện', icon: FiFeather, area: 'news' },
      { to: '/khoanh-khac', label: 'Ảnh', icon: FiImage, area: 'media' },
      { to: '/so-ghi-chep', label: 'Bài giảng', icon: FiBookOpen, area: 'content' },
      { to: '/video', label: 'Video', icon: FiVideo, area: 'media' },
      { to: '/chuong-trinh', label: 'Chương trình tuần', icon: FiMusic, area: 'content' },
      { to: '/thong-bao-day', label: 'Gửi thông báo', icon: FiSend, area: 'content' },
    ],
  },
  {
    title: 'Đố Kinh Thánh',
    collapsed: true,
    items: [
      { to: '/do-kinh-thanh', label: 'Bộ đề & mở phòng', icon: FiAward, area: 'quiz', exact: true, also: ['/do-kinh-thanh/phong'] },
      { to: '/do-kinh-thanh/ket-qua', label: 'Kết quả', icon: FiList, area: 'quiz' },
      { to: '/do-kinh-thanh/giao-dien', label: 'Nhạc & giao diện', icon: FiSliders, area: 'quiz' },
    ],
  },
  {
    title: 'Sửa trang web',
    collapsed: true,
    items: [
      { to: '/website/home', label: 'Trang chủ', icon: FiMonitor, area: 'site' },
      { to: '/website/about', label: 'Giới thiệu', icon: FiInfo, area: 'site' },
      { to: '/trinh-dieu-chinh/chu-de', label: 'Chủ đề năm', icon: FiFlag, area: 'site' },
      { to: '/trinh-dieu-chinh/sinh-hoat', label: 'Sinh hoạt', icon: FiCalendar, area: 'site', also: ['/trang-hoat-dong'] },
      { to: '/trinh-dieu-chinh/muc-vu', label: 'Mục vụ', icon: FiLayers, area: 'site' },
      { to: '/website/general', label: 'Liên hệ & chân trang', icon: FiMapPin, area: 'site' },
      { to: '/website/giving', label: 'Dâng hiến', icon: FiHeart, area: 'site' },
    ],
  },
  {
    title: 'Hộp thư & số liệu',
    items: [
      { to: '/lien-he', label: 'Tin nhắn', icon: FiMessageCircle, badge: 'contacts', area: 'inbox' },
      { to: '/truy-cap', label: 'Số liệu', icon: FiBarChart2, also: ['/tong-quan'], area: 'inbox' },
    ],
  },
];

const ADMIN_GROUP: NavGroup = {
  title: 'Quản trị',
  items: [
    // Trưởng ban duyệt / trả lại; các ban xem yêu cầu của mình (bị trả lại thì sửa theo nhận xét).
    { to: '/duyet', label: 'Duyệt thay đổi', icon: FiCheckCircle, area: 'review', badge: 'pending' },
    // Chỉ Trưởng ban (Admin tổng): tạo tài khoản cho từng ban + đổi quyền.
    { to: '/tai-khoan', label: 'Tạo tài khoản', icon: FiUserPlus, area: 'admin', exact: true },
    { to: '/tai-khoan/danh-sach', label: 'Danh sách tài khoản', icon: FiUsers, area: 'admin' },
  ],
};

/** Các nhóm menu của vai trò, theo thứ tự hiện. Nhóm đầu không có tiêu đề (mục "Bắt đầu"). */
export const navGroups = (role: ProfileRole | undefined): NavGroup[] =>
  [{ title: '', items: [START] }, ...(INTERNAL_ENABLED ? INTERNAL_GROUPS : []), ...WEB_GROUPS, ADMIN_GROUP]
    .map((g) => ({ ...g, items: g.items.filter((item) => canUse(role, item.area)) }))
    .filter((g) => g.items.length > 0);

/** Toàn bộ nội dung web (12 phần, có cả Cấu trúc web) — mục nâng cao, không nằm trong menu chính. */
export const ADVANCED_WEBSITE_PATH = '/website';

const inside = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

export const isNavActive = (item: NavItem, pathname: string) =>
  (item.exact ? pathname === item.to : inside(pathname, item.to)) || (item.also ?? []).some((to) => inside(pathname, to));

const ALL_ITEMS = [START, ...[...INTERNAL_GROUPS, ...WEB_GROUPS, ADMIN_GROUP].flatMap((g) => g.items)];
const byPath = (to: string) => ALL_ITEMS.find((item) => item.to === to)!;

/** Trang mở đầu của vai trò (đăng nhập xong / vào đường dẫn không được phép). */
export const homeFor = (role: ProfileRole | undefined): string =>
  canUse(role, 'start') ? HOME_PATH : canUse(role, 'quiz') ? '/do-kinh-thanh' : '/dang-bai';

/** Tab trên thanh dưới điện thoại (tối đa 4, cộng nút "Thêm") — chỉ những mục vai trò được dùng. */
export const mobileTabs = (role: ProfileRole | undefined): NavItem[] =>
  (INTERNAL_ENABLED
    ? ['/', '/thanh-vien', '/cong-viec', '/lien-he']
    : ['/bat-dau', '/dang-bai', '/khoanh-khac', '/duyet', '/lien-he', '/do-kinh-thanh', '/do-kinh-thanh/ket-qua', '/do-kinh-thanh/giao-dien']
  )
    .map(byPath)
    .filter((item) => canUse(role, item.area))
    .slice(0, 4);

/** Khu vực của đường dẫn (để chặn vào thẳng bằng URL); null = trang chung không thuộc mục nào. */
export const areaOf = (pathname: string): Area | null => {
  if (pathname === '/') return INTERNAL_ENABLED ? 'internal' : null;
  const item = findNavItem(pathname);
  if (item) return item.area;
  if (inside(pathname, ADVANCED_WEBSITE_PATH)) return 'site';
  return null;
};

/** Vai trò có được mở đường dẫn này không. Trang chung (null) chỉ dành cho vai trò có "Bắt đầu". */
export const canOpen = (role: ProfileRole | undefined, pathname: string): boolean => {
  const area = areaOf(pathname);
  return area ? canUse(role, area) : canUse(role, 'start');
};

/** Tên phụ cho màn hình con — phần đầu vẫn là tên mục menu. */
const SUB_TITLES: [string, string][] = [
  ['/chuong-trinh/moi', 'Chương trình tuần · Soạn mới'],
  ['/trang-hoat-dong', 'Sinh hoạt · Trang riêng từng hoạt động'],
  ['/tong-quan', 'Số liệu · Dung lượng'],
  ['/truy-cap', 'Số liệu · Lượt xem'],
];

/** Mục menu ứng với đường dẫn (không tính '/' — trang tổng quan nội bộ). */
export const findNavItem = (pathname: string) =>
  ALL_ITEMS.filter((it) => it.to !== '/' && (inside(pathname, it.to) || (it.also ?? []).some((to) => inside(pathname, to))))
    // Khớp dài nhất thắng: /do-kinh-thanh/ket-qua là "Kết quả", không phải "Bộ đề".
    .sort((a, b) => b.to.length - a.to.length)[0];

/** Tên nhóm menu chứa trang (hiện phía trên tiêu đề Topbar để biết đang ở đâu); '' nếu không thuộc nhóm. */
export const pageGroup = (pathname: string): string => {
  const item = findNavItem(pathname);
  return (item && [...INTERNAL_GROUPS, ...WEB_GROUPS, ADMIN_GROUP].find((g) => g.items.includes(item))?.title) || '';
};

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
