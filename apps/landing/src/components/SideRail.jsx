import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  PiArrowRight,
  PiBookOpenText,
  PiBooks,
  PiCalendarDots,
  PiCaretRight,
  PiChatCircleText,
  PiDotOutline,
  PiFlag,
  PiHandHeart,
  PiHandsPraying,
  PiHouse,
  PiImages,
  PiInfo,
  PiMoon,
  PiNewspaper,
  PiPlayCircle,
  PiSun,
  PiSunHorizon,
  PiTranslate,
} from "react-icons/pi";
import { expandActivities, groupNav, nav, sheetNav } from "../lib/nav.js";
import { content } from "../lib/siteContent.js";
import { activityList } from "../lib/activities.js";
import { useTheme } from "../lib/theme.js";
import { t, getLang, setLang } from "../lib/i18n.js";
import logoImg from "../assets/logobtnsg.webp";

const ICONS = {
  "/gioi-thieu": PiInfo,
  "/chu-de": PiFlag,
  "/sinh-hoat": PiCalendarDots,
  "/muc-vu": PiHandsPraying,
  "/tin-tuc": PiNewspaper,
  "/bai-giang": PiBookOpenText,
  "/tinh-nguyen": PiSunHorizon,
  "/video": PiPlayCircle,
  "/thu-vien": PiImages,
  "/lien-he": PiChatCircleText,
};
const GROUP_ICONS = { "Bài đọc": PiBooks, "Hoạt động": PiCalendarDots };
const DESCS = Object.fromEntries(sheetNav.map((item) => [item.to, item.desc]));
const isIn = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

/** Nhóm (Bài đọc, Hoạt động): bấm/rê chuột mở bảng con bên phải; Esc, bấm ngoài, rời focus, đổi trang thì đóng. */
function RailGroup({ group, items }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const hovering = useRef(false);
  const menuId = useId();
  const Icon = GROUP_ICONS[group] ?? ICONS[items[0].to] ?? PiDotOutline;
  const active = items.some((item) => isIn(pathname, item.to));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current?.contains(e.target) || setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <li
      ref={ref}
      className="srail-group"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = true;
        setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = false;
        setOpen(false);
      }}
      onBlur={(e) => e.relatedTarget && !ref.current.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        ref.current.querySelector("button").focus();
      }}
    >
      <button
        type="button"
        className={`srail-item${active ? " active" : ""}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => (hovering.current ? true : !o))}
      >
        <Icon className="srail-icon" aria-hidden="true" />
        <span className="srail-label">{t(group)}</span>
        <PiCaretRight className="srail-caret" aria-hidden="true" />
      </button>
      {open && (
        <ul id={menuId} className="srail-menu">
          <li className="srail-menu-title" aria-hidden="true">
            {t(group)}
          </li>
          {items.map((item) => {
            const desc = item.desc ?? DESCS[item.to];
            return (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === "/sinh-hoat"} className="srail-sub">
                  <strong>{t(item.label)}</strong>
                  {desc && <small>{t(desc)}</small>}
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/**
 * Thanh điều hướng dọc cho màn hình lớn: viên dọc nổi bên trái chỉ có icon, rê chuột (hoặc Tab tới) thì
 * mở rộng hiện tên từng trang. Logo của Ban ở đầu là nút về trang chủ. Màn hình nhỏ vẫn dùng Nav + BottomNav.
 */
export default function SideRail() {
  const [theme, toggleTheme] = useTheme();
  const isEn = getLang() === "en";
  const { general, navItems, givingPage } = content;
  const visibleNav = expandActivities(
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav,
    activityList(),
  );

  return (
    <aside className="srail" aria-label={t("Điều hướng chính")}>
      <Link className="srail-logo" to="/" aria-label={t("{name} — Trang chủ", { name: `${general.brand} ${general.brandCity}` })}>
        <img src={logoImg} alt="" width="44" height="44" />
        <span className="srail-label srail-brand">
          {general.brand}
          <em>{general.brandCity}</em>
        </span>
      </Link>

      <ul className="srail-list">
        <li>
          <NavLink to="/" end className="srail-item">
            <PiHouse className="srail-icon" aria-hidden="true" />
            <span className="srail-label">{t("Trang chủ")}</span>
          </NavLink>
        </li>
        {groupNav(visibleNav).map(({ group, items }) => {
          if (group) return <RailGroup key={group} group={group} items={items} />;
          const [item] = items;
          const Icon = ICONS[item.to] ?? PiDotOutline;
          return (
            <li key={item.to}>
              <NavLink to={item.to} className="srail-item">
                <Icon className="srail-icon" aria-hidden="true" />
                <span className="srail-label">{t(item.label)}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>

      <div className="srail-foot">
        {givingPage?.showInNav !== false && (
          <NavLink to="/dang-hien" className="srail-item srail-give">
            <PiHandHeart className="srail-icon" aria-hidden="true" />
            <span className="srail-label">{t("Dâng hiến")}</span>
          </NavLink>
        )}
        <button
          type="button"
          className="srail-item"
          onClick={() => setLang(isEn ? "vi" : "en")}
          aria-label={isEn ? t("Chuyển sang tiếng Việt") : t("Chuyển sang tiếng Anh")}
        >
          <PiTranslate className="srail-icon" aria-hidden="true" />
          <span className="srail-label">{isEn ? "Tiếng Việt" : "English"}</span>
        </button>
        <button type="button" className="srail-item" onClick={toggleTheme} aria-label={t("Chuyển chế độ sáng/tối")}>
          {theme === "light" ? <PiMoon className="srail-icon" aria-hidden="true" /> : <PiSun className="srail-icon" aria-hidden="true" />}
          <span className="srail-label">{theme === "light" ? t("Chế độ tối") : t("Chế độ sáng")}</span>
        </button>
        <Link className="srail-cta" to="/sinh-hoat">
          <span>{t("Tham gia")}</span>
          <PiArrowRight aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
