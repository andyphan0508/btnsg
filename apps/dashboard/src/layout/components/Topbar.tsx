import { useLocation } from 'react-router-dom';
import { PROFILE_ROLE_LABELS, SITE_PAGES } from '@btnsg/shared';
import { useAuth } from '../../auth/AuthContext';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Tổng quan',
  '/tong-quan': 'Tổng quan',
  '/lien-he': 'Liên hệ',
  '/truy-cap': 'Truy cập',
  '/thanh-vien': 'Quản lý thành viên & nhân sự',
  '/diem-danh': 'Điểm danh sinh hoạt',
  '/lich-sinh-hoat': 'Lịch sinh hoạt',
  '/cong-viec': 'Đầu mục công việc',
  '/thong-bao': 'Thông báo',
  '/de-xuat': 'Đề xuất / Request',
  '/thu-chi': 'Quản lý thu chi',
  '/ke-hoach': 'Kế hoạch',
  '/email-bdh': 'Gửi email Ban Điều Hành',
  '/dang-bai': 'Tin tức',
  '/tinh-nguyen-bai': 'Tĩnh nguyện',
  '/video': 'Video',
  '/khoanh-khac': 'Ảnh – Khoảnh khắc',
  '/chuong-trinh': 'Chương trình thờ phượng',
  '/so-ghi-chep': 'Bài giảng & ghi chép',
  '/thong-bao-day': 'Thông báo đẩy',
  '/tai-khoan': 'Quản lý tài khoản',
  '/website': 'Nội dung website',
  '/trinh-dieu-chinh/chu-de': 'Trình điều chỉnh · Chủ đề năm & Bài hát',
  '/trinh-dieu-chinh/sinh-hoat': 'Trình điều chỉnh · Nhịp sinh hoạt',
  '/trang-hoat-dong': 'Trang hoạt động',
  '/trinh-dieu-chinh/muc-vu': 'Trình điều chỉnh · Trang Mục vụ',
  '/trinh-dieu-chinh/hoat-dong': 'Trình điều chỉnh · Mục vụ & Nhịp sinh hoạt',
};

/** Khớp theo tiền tố để trang con (sửa chương trình, tab website…) vẫn có tiêu đề đúng. */
const getTitle = (path: string): string => {
  if (PAGE_TITLES[path]) return PAGE_TITLES[path];
  const list = PAGE_TITLES['/chuong-trinh'];
  if (path === '/chuong-trinh/moi') return `${list} · Tạo mới`;
  if (path.startsWith('/chuong-trinh/')) return `${list} · Sửa`;
  if (path.startsWith('/trang-hoat-dong/')) return PAGE_TITLES['/trang-hoat-dong'];
  if (path.startsWith('/website/')) {
    const page = SITE_PAGES.find((p) => p.id === path.split('/')[2]);
    return page ? `${PAGE_TITLES['/website']} · ${page.label}` : PAGE_TITLES['/website'];
  }
  const known = Object.keys(PAGE_TITLES).find((key) => key !== '/' && path.startsWith(`${key}/`));
  return known ? PAGE_TITLES[known] : 'Dashboard';
};

const formatTodayLabel = (): string => {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
};

const Topbar = () => {
  const location = useLocation();
  const { profile, isDemo, signOut } = useAuth();
  const title = getTitle(location.pathname);

  return (
    <header className="topbar">
      <div className="topbar-title">{title}</div>
      <div style={styles.right}>
        <div className="topbar-date">{formatTodayLabel()}</div>
        {profile && (
          <div style={styles.user}>
            <div style={styles.userInfo}>
              <span style={styles.userName}>{profile.fullName}</span>
              <span className={`badge ${profile.role === 'admin' ? 'badge-brand' : 'badge-blue'}`}>
                {isDemo ? 'Demo' : PROFILE_ROLE_LABELS[profile.role]}
              </span>
            </div>
            {!isDemo && (
              <button className="btn btn-ghost btn-sm" onClick={() => signOut()} title="Đăng xuất">
                Đăng xuất
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Topbar;

const styles = {
  right: { display: 'flex', alignItems: 'center', gap: 16 },
  user: { display: 'flex', alignItems: 'center', gap: 10 },
  userInfo: { display: 'flex', alignItems: 'center', gap: 8 },
  userName: { fontSize: '0.85rem', fontWeight: 700, color: 'var(--ink)' },
};
