import { useLocation } from 'react-router-dom';
import { FiChevronRight } from 'react-icons/fi';
import { PROFILE_ROLE_LABELS } from '@btnsg/shared';
import { useAuth } from '../../auth/AuthContext';
import { pageGroup, pageTitle } from '../nav';

const todayLabel = () =>
  new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

const Topbar = () => {
  const { pathname, search } = useLocation();
  const { profile, isDemo } = useAuth();
  const advanced = search.includes('nang-cao');
  const title = pageTitle(pathname, advanced);
  const group = advanced ? '' : pageGroup(pathname);

  return (
    <header className="topbar">
      <div className="topbar-heading">
        {group && (
          <div className="topbar-crumb">
            {group}
            <FiChevronRight aria-hidden />
          </div>
        )}
        <h1 className="topbar-title">{title}</h1>
      </div>
      <div className="topbar-right">
        <div className="topbar-date">{todayLabel()}</div>
        {/* Máy tính: thẻ người dùng nằm cuối sidebar; điện thoại: hiện gọn ở đây (đăng xuất trong nút "Thêm"). */}
        {profile && (
          <div className="topbar-user">
            <span className="topbar-user-name">{profile.fullName}</span>
            <span className={`badge ${profile.role === 'admin' || profile.role === 'bdh' ? 'badge-brand' : 'badge-blue'}`}>
              {isDemo ? 'Demo' : PROFILE_ROLE_LABELS[profile.role]}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};

export default Topbar;
