import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { DialogProvider } from './components/DialogProvider';
import { FINANCE_ENABLED, INTERNAL_ENABLED } from './lib/features';
import { RequireAuth } from './auth/guards';
import DashboardLayout from './layout';
import LoadingState from './components/LoadingState';
import LoginScreen from './screens/Login';

// Mỗi màn hình tải riêng khi vào tới — bundle đầu nhẹ hơn.
const AccountsScreen = lazy(() => import('./screens/Accounts'));
const ReviewScreen = lazy(() => import('./screens/Review'));
const AnnouncementsScreen = lazy(() => import('./screens/Announcements'));
const AttendanceScreen = lazy(() => import('./screens/Attendance'));
const EmailScreen = lazy(() => import('./screens/Email'));
const FinanceScreen = lazy(() => import('./screens/Finance'));
const MembersScreen = lazy(() => import('./screens/Members'));
const MomentsScreen = lazy(() => import('./screens/Moments'));
const NewsScreen = lazy(() => import('./screens/News'));
const NotebookScreen = lazy(() => import('./screens/Notebook'));
const PushNotifyScreen = lazy(() => import('./screens/PushNotify'));
const StatsScreen = lazy(() => import('./screens/Stats'));
const HomeScreen = lazy(() => import('./screens/Home'));
const AnalyticsScreen = lazy(() => import('./screens/Analytics'));
const ContactsScreen = lazy(() => import('./screens/Contacts'));
const OverviewScreen = lazy(() => import('./screens/Overview'));
const PlansScreen = lazy(() => import('./screens/Plans'));
const ProgramEditorScreen = lazy(() => import('./screens/ProgramEditor'));
const ProgramsScreen = lazy(() => import('./screens/Programs'));
const RequestsScreen = lazy(() => import('./screens/Requests'));
const ScheduleScreen = lazy(() => import('./screens/Schedule'));
const TasksScreen = lazy(() => import('./screens/Tasks'));
const WebsiteScreen = lazy(() => import('./screens/Website'));
const ShowcaseEditorScreen = lazy(() => import('./screens/ShowcaseEditor'));
const ActivityPagesScreen = lazy(() => import('./screens/ActivityPages'));
const ThemeYearEditorScreen = lazy(() => import('./screens/ThemeYearEditor'));
const VideosScreen = lazy(() => import('./screens/Videos'));
const QuizScreen = lazy(() => import('./screens/Quiz'));
const QuizThemeScreen = lazy(() => import('./screens/Quiz/Theme'));
const QuizHostScreen = lazy(() => import('./screens/Quiz/Host'));
const QuizDisplayScreen = lazy(() => import('./screens/Quiz/Display'));

export default function App() {
  return (
    <AuthProvider>
      <DialogProvider>
        <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/dang-nhap" element={<LoginScreen />} />
          <Route element={<RequireAuth />}>
            {/* Bảng điều khiển phòng + cửa sổ màn chiếu (màn hình thứ 2): toàn màn hình, không sidebar. */}
            <Route path="/do-kinh-thanh/phong/:pin" element={<QuizHostScreen />} />
            <Route path="/do-kinh-thanh/phong/:pin/man-chieu" element={<QuizDisplayScreen />} />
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
                <Route path="*" element={<Navigate to="/bat-dau" replace />} />
              )}
              <Route path="/bat-dau" element={<HomeScreen />} />
              <Route path="/tong-quan" element={<StatsScreen />} />
              <Route path="/lien-he" element={<ContactsScreen />} />
              <Route path="/truy-cap" element={<AnalyticsScreen />} />
              <Route path="/chuong-trinh" element={<ProgramsScreen />} />
              <Route path="/chuong-trinh/moi" element={<ProgramEditorScreen />} />
              <Route path="/chuong-trinh/:id" element={<ProgramEditorScreen />} />
              <Route path="/so-ghi-chep" element={<NotebookScreen />} />
              <Route path="/dang-bai" element={<NewsScreen />} />
              <Route path="/tinh-nguyen-bai" element={<NewsScreen key="tn" />} />
              <Route path="/video" element={<VideosScreen />} />
              <Route path="/do-kinh-thanh" element={<QuizScreen view="sets" />} />
              <Route path="/do-kinh-thanh/ket-qua" element={<QuizScreen view="results" key="results" />} />
              <Route path="/do-kinh-thanh/giao-dien" element={<QuizThemeScreen />} />
              <Route path="/khoanh-khac" element={<MomentsScreen />} />
              <Route path="/thong-bao-day" element={<PushNotifyScreen />} />
              <Route path="/website/:pageId?" element={<WebsiteScreen />} />
              <Route path="/trinh-dieu-chinh/chu-de" element={<ThemeYearEditorScreen />} />
              <Route path="/trinh-dieu-chinh/sinh-hoat" element={<ShowcaseEditorScreen mode="schedule" />} />
              <Route path="/trang-hoat-dong/:slug?" element={<ActivityPagesScreen />} />
              <Route path="/trinh-dieu-chinh/muc-vu" element={<ShowcaseEditorScreen mode="ministry" />} />
              <Route
                path="/trinh-dieu-chinh/hoat-dong"
                element={<Navigate to="/trinh-dieu-chinh/sinh-hoat" replace />}
              />
              {/* Quyền từng trang (kể cả Tài khoản chỉ cho Admin tổng) do RequireAuth + layout/nav.ts kiểm. */}
              <Route path="/duyet" element={<ReviewScreen />} />
              <Route path="/tai-khoan" element={<AccountsScreen view="create" key="create" />} />
              <Route path="/tai-khoan/danh-sach" element={<AccountsScreen view="list" key="list" />} />
            </Route>
          </Route>
        </Routes>
        </Suspense>
      </DialogProvider>
    </AuthProvider>
  );
}
