import LoadingState from '../components/LoadingState';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { canOpen, homeFor } from '../layout/nav';
import { useAuth } from './AuthContext';

const PendingApproval = () => {
  const { profile, signOut } = useAuth();
  return (
    <div style={pendingStyles.wrap}>
      <div className="card" style={pendingStyles.card}>
        <h2 style={{ fontSize: '1.15rem' }}>Tài khoản đang chờ duyệt</h2>
        <p style={pendingStyles.text}>
          Tài khoản <strong>{profile?.email}</strong> đã được tạo nhưng chưa được Quản trị viên phê duyệt.
          Vui lòng liên hệ Trưởng ban / Quản trị viên để được cấp quyền truy cập.
        </p>
        <button className="btn btn-outline" onClick={() => signOut()}>
          Đăng xuất
        </button>
      </div>
    </div>
  );
};

/**
 * Chặn toàn bộ dashboard: chưa đăng nhập → /dang-nhap; chưa duyệt → màn hình chờ;
 * trang ngoài quyền của ban (VD người viết bài mở /website) → về trang đầu của vai trò.
 * Chỉ là lớp giao diện — dữ liệu vẫn do RLS ở Supabase chặn (migration 0016).
 */
export const RequireAuth = () => {
  const { loading, isAuthenticated, profile } = useAuth();
  const { pathname } = useLocation();

  if (loading) return <LoadingState label="Đang kiểm tra đăng nhập…" />;
  if (!isAuthenticated) return <Navigate to="/dang-nhap" replace />;
  if (!profile?.approved) return <PendingApproval />;
  if (!canOpen(profile.role, pathname)) return <Navigate to={homeFor(profile.role)} replace />;
  return <Outlet />;
};

const pendingStyles = {
  wrap: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--paper)',
    padding: 20,
  },
  card: { maxWidth: 420, display: 'flex', flexDirection: 'column' as const, gap: 12 },
  text: { color: 'var(--ink-2)', fontSize: '0.9rem', lineHeight: 1.6 },
};
