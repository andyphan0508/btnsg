import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import LoadingState from '../ui/LoadingState';
import MobileTabBar from './components/MobileTabBar';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';

const DashboardLayout = () => {
  return (
    <div className="shell">
      {/* Sidebar cho màn hình lớn — CSS tự ẩn trên mobile, nhường chỗ cho thanh tab dưới */}
      <Sidebar />
      <div className="shell-main">
        <Topbar />
        <main className="shell-content">
          {/* Suspense ở đây (không phải quanh cả app) để sidebar/topbar vẫn còn khi tải code màn hình mới. */}
          <Suspense fallback={<LoadingState label="Đang mở trang…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
};

export default DashboardLayout;
