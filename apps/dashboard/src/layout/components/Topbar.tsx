import { Link, useLocation } from 'react-router-dom';
import { PROFILE_ROLE_LABELS } from '@btnsg/shared';
import { useAuth } from '../../auth/AuthContext';
import { pageTitle } from '../nav';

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
  const { profile, isAdmin, isDemo, signOut } = useAuth();
  const title = pageTitle(location.pathname, location.search.includes('nang-cao'));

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
            {/* Tài khoản nằm ở đây (không trong sidebar) để menu máy tính vừa một màn hình; điện thoại có trong "Thêm". */}
            {isAdmin && (
              <Link to="/tai-khoan" className="btn btn-ghost btn-sm topbar-admin">
                Tài khoản
              </Link>
            )}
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
