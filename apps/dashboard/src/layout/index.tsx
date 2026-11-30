import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import LoadingState from '../ui/LoadingState';
import MobileTabBar from './components/MobileTabBar';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';

/** Số cuộc trò chuyện khách nhắn mà Ban chưa đọc — đếm lại khi đổi trang, quay lại tab, và mỗi phút. */
const useUnreadContacts = (): number => {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!supabase) return undefined;
    const client = supabase;
    let alive = true;
    const load = async () => {
      const { count: n, error } = await client
        .from('contact_threads')
        .select('id', { count: 'exact', head: true })
        .eq('unread_admin', true);
      if (alive && !error) setCount(n ?? 0);
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener('focus', load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [pathname]);
  return count;
};

const DashboardLayout = () => {
  const unread = useUnreadContacts();
  return (
    <div className="shell">
      {/* Sidebar cho màn hình lớn — CSS tự ẩn trên mobile, nhường chỗ cho thanh tab dưới */}
      <Sidebar unread={unread} />
      <div className="shell-main">
        <Topbar />
        <main className="shell-content">
          {/* Suspense ở đây (không phải quanh cả app) để sidebar/topbar vẫn còn khi tải code màn hình mới. */}
          <Suspense fallback={<LoadingState label="Đang mở trang…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileTabBar unread={unread} />
    </div>
  );
};

export default DashboardLayout;
