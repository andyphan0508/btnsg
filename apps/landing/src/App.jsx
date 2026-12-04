import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { LazyMotion, domAnimation } from "motion/react";
import { Route, Routes, useLocation } from "react-router-dom";
import Nav from "./components/Nav.jsx";
import BottomNav from "./components/BottomNav.jsx";
import SideRail from "./components/SideRail.jsx";
import Footer from "./components/Footer.jsx";
import ContactFab from "./components/ContactFab.jsx";
import PushPrompt from "./components/PushPrompt.jsx";
import NotFound from "./components/NotFound.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { PageSkeleton } from "./components/Skeleton.jsx";
import Home from "./pages/Home.jsx";
import { scrollToTop } from "./lib/scroll.js";
import { useAnalytics } from "./lib/analytics.js";
import { isPreview, useSiteContent } from "./lib/siteContent.js";

import { t } from "./lib/i18n.js";
import { trackLoad } from "./lib/loading.js";
// Trang chủ nằm trong bundle chính; các trang con tách chunk riêng và được tải trước
// khi trình duyệt rảnh, nên lượt vào đầu nhẹ hơn mà chuyển trang vẫn tức thì.
const pages = {
  About: () => import("./pages/About.jsx"),
  Theme: () => import("./pages/Theme.jsx"),
  Activities: () => import("./pages/Activities.jsx"),
  ActivityDetail: () => import("./pages/ActivityDetail.jsx"),
  Ministry: () => import("./pages/Ministry.jsx"),
  ContactPage: () => import("./pages/ContactPage.jsx"),
  Giving: () => import("./pages/Giving.jsx"),
  Gallery: () => import("./pages/Gallery.jsx"),
  News: () => import("./pages/News.jsx"),
  NewsPost: () => import("./pages/NewsPost.jsx"),
  Tag: () => import("./pages/Tag.jsx"),
  Sermons: () => import("./pages/Sermons.jsx"),
  Videos: () => import("./pages/Videos.jsx"),
  VideoDetail: () => import("./pages/VideoDetail.jsx"),
};
const About = lazy(() => trackLoad(pages.About()));
const Theme = lazy(() => trackLoad(pages.Theme()));
const Activities = lazy(() => trackLoad(pages.Activities()));
const ActivityDetail = lazy(() => trackLoad(pages.ActivityDetail()));
const Ministry = lazy(() => trackLoad(pages.Ministry()));
const Giving = lazy(() => trackLoad(pages.Giving()));
const ContactPage = lazy(() => trackLoad(pages.ContactPage()));
const Gallery = lazy(() => trackLoad(pages.Gallery()));
const News = lazy(() => trackLoad(pages.News()));
const NewsPost = lazy(() => trackLoad(pages.NewsPost()));
const Tag = lazy(() => trackLoad(pages.Tag()));
const Sermons = lazy(() => trackLoad(pages.Sermons()));
const Videos = lazy(() => trackLoad(pages.Videos()));
const VideoDetail = lazy(() => trackLoad(pages.VideoDetail()));
// Đố Kinh Thánh: không tải trước lúc rảnh (khách thường không cần), chỉ tải khi mở /do-vui.
const Quiz = lazy(() => trackLoad(import("./pages/Quiz.jsx")));

const whenIdle = window.requestIdleCallback ?? ((callback) => setTimeout(callback, 1500));

/** Cuộn lên đầu khi đổi route (trừ khi có anchor #). */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);
  useLayoutEffect(() => {
    if (!hash) scrollToTop();
    // Từ lần chuyển trang thứ hai mới bật hiệu ứng chuyển cảnh (index.css: html.has-navigated).
    if (first.current) first.current = false;
    else document.documentElement.classList.add("has-navigated");
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const location = useLocation();
  // Màn chơi Đố Kinh Thánh chiếm trọn màn hình điện thoại: ẩn menu, chân trang, nút nổi.
  const game = location.pathname === "/do-vui";
  useSiteContent();
  useAnalytics();

  useEffect(() => {
    whenIdle(() => Object.values(pages).forEach((load) => load().catch(() => {})));
  }, []);

  return (
    // domAnimation: chỉ animate/exit/hover/tap — không kéo thả, không layout.
    <LazyMotion features={domAnimation}>
      <ScrollManager />
      {!game && <Nav />}
      {!game && <SideRail />}
      <div className="page" key={location.pathname}>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageSkeleton />}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/gioi-thieu" element={<About />} />
              <Route path="/chu-de" element={<Theme />} />
              <Route path="/sinh-hoat" element={<Activities />} />
              <Route path="/sinh-hoat/:slug" element={<ActivityDetail />} />
              <Route path="/muc-vu" element={<Ministry />} />
              <Route path="/lien-he" element={<ContactPage />} />
              <Route path="/dang-hien" element={<Giving />} />
              <Route path="/thu-vien" element={<Gallery />} />
              <Route path="/tin-tuc" element={<News />} />
              <Route path="/tin-tuc/:postId" element={<NewsPost />} />
              <Route path="/tinh-nguyen" element={<News category="tinh-nguyen" />} />
              <Route path="/tinh-nguyen/:postId" element={<NewsPost category="tinh-nguyen" />} />
              <Route path="/the/:tag" element={<Tag />} />
              <Route path="/bai-giang" element={<Sermons />} />
              <Route path="/bai-giang/:sermonId" element={<Sermons />} />
              <Route path="/video" element={<Videos />} />
              <Route path="/video/:videoId" element={<VideoDetail />} />
              <Route path="/do-vui" element={<Quiz />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
      {!game && <Footer />}
      {!game && <ContactFab />}
      {!isPreview && !game && <PushPrompt />}
      {isPreview && <div className="preview-badge">{t("Bản xem trước")}</div>}
      {!game && <BottomNav />}
    </LazyMotion>
  );
}
