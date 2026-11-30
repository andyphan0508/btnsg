import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  PiHouse,
  PiCalendarDots,
  PiNewspaper,
  PiImages,
  PiCaretRight,
  PiSun,
  PiMoon,
  PiX,
  PiFacebookLogo,
} from "react-icons/pi";
import { m, AnimatePresence } from "motion/react";
import { bottomNav, expandActivities, groupNav, sheetNav } from "../lib/nav.js";
import { content } from "../lib/siteContent.js";
import { activityList } from "../lib/activities.js";
import { extProps } from "../lib/links.js";
import { useTheme } from "../lib/theme.js";
import { useScrollLock } from "../lib/scroll.js";
import logoImg from "../assets/logobtnsg.webp";

import { t, getLang, setLang } from "../lib/i18n.js";
const ICONS = {
  home: PiHouse,
  calendar: PiCalendarDots,
  news: PiNewspaper,
  image: PiImages,
};

/**
 * Dock kính cho mobile: 2 mục trái + logo tròn nổi ở giữa + 2 mục phải.
 * Bấm logo mở bottom sheet kính với các trang còn lại.
 */
export default function BottomNav() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const location = useLocation();
  const { general, navItems } = content;
  // Dashboard có thể ẩn/đổi tên mục: ẩn mục bị tắt, nhãn dài lấy từ navItems (nhãn ngắn của thanh dưới giữ nguyên).
  const navConfig = Array.isArray(navItems) ? navItems : [];
  const isShown = (item) => navConfig.find((n) => n.to === item.to)?.visible !== false;
  const barItems = bottomNav.filter(isShown);
  const baseSheet = sheetNav
    .filter(isShown)
    .map((item) => {
      const cfg = navConfig.find((n) => n.to === item.to);
      return { ...item, label: cfg?.label || item.label, group: cfg?.group };
    });
  // Mục "Sinh hoạt" không nằm trong sheetNav (đã có ở thanh dưới) → thêm nhóm "Hoạt động" sau "Chủ đề năm".
  const scheduleItem = {
    to: "/sinh-hoat",
    desc: "Các buổi nhóm trong tuần",
    group: navConfig.find((n) => n.to === "/sinh-hoat")?.group,
  };
  const activities = isShown(scheduleItem)
    ? activityList().map((a) => ({ ...a, desc: [a.day, a.time].filter(Boolean).join(" · ") }))
    : [];
  const at = baseSheet.findIndex((item) => item.to === "/chu-de") + 1;
  const sheetItems = [
    ...baseSheet.slice(0, at),
    ...(activities.length ? expandActivities([scheduleItem], activities) : []),
    ...baseSheet.slice(at),
  ];
  useScrollLock(sheetOpen);

  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const renderItem = (item) => {
    const Icon = ICONS[item.icon] ?? PiHouse;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === "/"}
        className={({ isActive }) => `bnav-item${isActive ? " active" : ""}`}
      >
        <Icon className="bnav-icon" />
        <span>{t(item.label)}</span>
      </NavLink>
    );
  };

  return (
    <>
      <AnimatePresence>
        {sheetOpen && (
          <m.div
            className="bnav-backdrop"
            onClick={() => setSheetOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sheetOpen && (
          <m.div
            className="bnav-sheet glass is-solid"
            role="dialog"
            aria-modal="true"
            aria-label={t("Menu Ban Thanh Niên")}
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "110%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            <div className="bnav-handle" />
            <div className="bnav-sheet-head">
              <div className="bnav-brand">
                <img src={logoImg} alt="" />
                <div>
                  <strong>
                    {general.brand} {general.brandCity}
                  </strong>
                  <small>{general.orgLine}</small>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSheetOpen(false)}
                aria-label={t("Đóng menu")}
              >
                <PiX />
              </button>
            </div>

            <div className="bnav-links">
              {groupNav(sheetItems).map(({ group, items }) => (
                <div key={group || items[0].to} className="bnav-group">
                  {group && <h3 className="bnav-group-title">{t(group)}</h3>}
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/sinh-hoat"}
                      className={({ isActive }) => `bnav-link${isActive ? " active" : ""}`}
                    >
                      <span>
                        <strong>{t(item.label)}</strong>
                        <small>{t(item.desc)}</small>
                      </span>
                      <PiCaretRight aria-hidden="true" />
                    </NavLink>
                  ))}
                </div>
              ))}
            </div>

            <div className="bnav-lang" role="group" aria-label={t("Ngôn ngữ / Language")}>
              <span>{t("Ngôn ngữ / Language")}</span>
              <div className="bnav-lang-pills">
                {[
                  ["vi", "Tiếng Việt"],
                  ["en", "English"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    className={`bnav-lang-pill${getLang() === code ? " active" : ""}`}
                    aria-pressed={getLang() === code}
                    onClick={() => setLang(code)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bnav-sheet-foot">
              <button type="button" className="bnav-action" onClick={toggleTheme}>
                {theme === "light" ? <PiMoon /> : <PiSun />}
                <span>{theme === "light" ? t("Chế độ tối") : t("Chế độ sáng")}</span>
              </button>
              <a
                className="bnav-action"
                href={general.facebook}
                {...extProps(general.facebook)}
              >
                <PiFacebookLogo />
                <span>{t("Fanpage")}</span>
              </a>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <nav className="bottom-nav glass is-solid" aria-label={t("Điều hướng nhanh")}>
        <div className="bnav-side">{barItems.slice(0, 2).map(renderItem)}</div>

        <button
          type="button"
          className={`bnav-logo${sheetOpen ? " is-open" : ""}`}
          onClick={() => setSheetOpen((o) => !o)}
          aria-expanded={sheetOpen}
          aria-label={sheetOpen ? t("Đóng menu") : t("Mở menu Ban Thanh Niên")}
        >
          <img src={logoImg} alt="" />
        </button>

        <div className="bnav-side">{barItems.slice(2).map(renderItem)}</div>
      </nav>
    </>
  );
}
