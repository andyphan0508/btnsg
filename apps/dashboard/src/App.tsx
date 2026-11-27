import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { DialogProvider } from './ui/DialogProvider';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from './lib/features';
import { RequireAdmin, RequireAuth } from './auth/guards';
import DashboardLayout from './layout';
import AccountsScreen from './screens/Accounts';
import AnnouncementsScreen from './screens/Announcements';
import AttendanceScreen from './screens/Attendance';
import EmailScreen from './screens/Email';
import FinanceScreen from './screens/Finance';
import LoginScreen from './screens/Login';
import MembersScreen from './screens/Members';
import MomentsScreen from './screens/Moments';
import NewsScreen from './screens/News';
import NotebookScreen from './screens/Notebook';
import PushNotifyScreen from './screens/PushNotify';
import OverviewScreen from './screens/Overview';
import PlansScreen from './screens/Plans';
import ProgramEditorScreen from './screens/ProgramEditor';
import ProgramsScreen from './screens/Programs';
import RequestsScreen from './screens/Requests';
import ScheduleScreen from './screens/Schedule';
import TasksScreen from './screens/Tasks';
import WebsiteScreen from './screens/Website';
import ShowcaseEditorScreen from './screens/ShowcaseEditor';
import ThemeYearEditorScreen from './screens/ThemeYearEditor';
import VideosScreen from './screens/Videos';

export default function App() {
  return (
    <AuthProvider>
      <DialogProvider>
        <Routes>
          <Route path="/dang-nhap" element={<LoginScreen />} />
          <Route element={<RequireAuth />}>
            <Route element={<DashboardLayout />}>
              {INTERNAL_ENABLED ? (
                <>
                  <Route path="/" element={<OverviewScreen />} />
                  <Route path="/thanh-vien" element={<MembersScreen />} />
                  <Route path="/diem-danh" element={<AttendanceScreen />} />
                  <Route path="/lich-sinh-hoat" element={<ScheduleScreen />} />
                  <Route path="/cong-viec" element={<TasksScreen />} />
                  <Route path="/thong-bao" element={<AnnouncementsScreen />} />
                  <Route path="/de-xuat" element={<RequestsScreen />} />
                  {FINANCE_ENABLED && <Route path="/thu-chi" element={<FinanceScreen />} />}
                  <Route path="/ke-hoach" element={<PlansScreen />} />
                  <Route path="/email-bdh" element={<EmailScreen />} />
                </>
              ) : (
                // Dashboard chỉ cho website: trang chủ (và link cũ tới module đã ẩn) về màn hình đăng bài.
                <Route path="*" element={<Navigate to="/dang-bai" replace />} />
              )}
              <Route path="/chuong-trinh" element={<ProgramsScreen />} />
              <Route path="/chuong-trinh/moi" element={<ProgramEditorScreen />} />
              <Route path="/chuong-trinh/:id" element={<ProgramEditorScreen />} />
              <Route path="/so-ghi-chep" element={<NotebookScreen />} />
              <Route path="/dang-bai" element={<NewsScreen />} />
              <Route path="/video" element={<VideosScreen />} />
              <Route path="/khoanh-khac" element={<MomentsScreen />} />
              <Route path="/thong-bao-day" element={<PushNotifyScreen />} />
              <Route path="/website/:pageId?" element={<WebsiteScreen />} />
              <Route path="/trinh-dieu-chinh/chu-de" element={<ThemeYearEditorScreen />} />
              <Route path="/trinh-dieu-chinh/sinh-hoat" element={<ShowcaseEditorScreen mode="schedule" />} />
              <Route path="/trinh-dieu-chinh/muc-vu" element={<ShowcaseEditorScreen mode="ministry" />} />
              <Route
                path="/trinh-dieu-chinh/hoat-dong"
                element={<Navigate to="/trinh-dieu-chinh/sinh-hoat" replace />}
              />
              <Route element={<RequireAdmin />}>
                <Route path="/tai-khoan" element={<AccountsScreen />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </DialogProvider>
    </AuthProvider>
  );
}
