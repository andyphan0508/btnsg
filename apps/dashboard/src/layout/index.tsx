import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { supabase } from '../lib/supabase';
import LoadingState from '../components/LoadingState';
import MobileTabBar from './components/MobileTabBar';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import { canUse } from './nav';
import { countChanges } from '../api/changeRequests';

/** Số hiện cạnh mục menu: tin nhắn khách chưa đọc; thay đổi chờ duyệt (Trưởng ban) / bị trả lại (các ban). */
export type NavCounts = { contacts: number; pending: number };

const countRows = async (table: string, column: string): Promise<number> => {
  if (!supabase) return 0;
  const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).eq(column, true);
  return error ? 0 : count ?? 0; // chưa chạy migration 0016 (chưa có cột pending) → 0
};

/** Đếm lại khi đổi trang, quay lại tab, và mỗi phút — chỉ những gì vai trò được xem. */
const useNavCounts = (): NavCounts => {
  const { pathname } = useLocation();
  const { profile } = useAuth();
  const inbox = canUse(profile?.role, 'inbox');
  const review = canUse(profile?.role, 'review');
  const [counts, setCounts] = useState<NavCounts>({ contacts: 0, pending: 0 });
  useEffect(() => {
    if (!supabase || (!inbox && !review)) return undefined;
    let alive = true;
    const load = async () => {
      const [contacts, pending] = await Promise.all([
        inbox ? countRows('contact_threads', 'unread_admin') : 0,
        review ? countChanges() : 0,
      ]);
      if (alive) setCounts({ contacts, pending });
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener('focus', load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [pathname, inbox, review]);
  return counts;
};

const DashboardLayout = () => {
  const counts = useNavCounts();
  return (
    <div className="shell">
      {/* Sidebar cho màn hình lớn — CSS tự ẩn trên mobile, nhường chỗ cho thanh tab dưới */}
      <Sidebar counts={counts} />
      <div className="shell-main">
        <Topbar />
        <main className="shell-content">
          {/* Suspense ở đây (không phải quanh cả app) để sidebar/topbar vẫn còn khi tải code màn hình mới. */}
          <Suspense fallback={<LoadingState label="Đang mở trang…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileTabBar counts={counts} />
    </div>
  );
};

export default DashboardLayout;
