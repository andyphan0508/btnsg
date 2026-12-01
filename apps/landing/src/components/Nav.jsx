import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { PiArrowRight, PiCaretDown, PiHandHeart, PiMoon, PiSun } from "react-icons/pi";
import { expandActivities, groupNav, nav } from "../lib/nav.js";
import { content } from "../lib/siteContent.js";
import { activityList } from "../lib/activities.js";
import { useTheme } from "../lib/theme.js";
import logoImg from "../assets/logobtnsg.webp";

import { t, getLang, setLang } from "../lib/i18n.js";
/** Menu thả xuống cho các mục cùng nhóm: mở khi bấm/Enter/Space hoặc rê chuột; đóng khi Esc, bấm ngoài, rời focus, đổi trang. */
function NavGroup({ group, items }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const hovering = useRef(false);
  const menuId = useId();
  const active = items.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current?.contains(e.target) || setOpen(false);
    // Mở bằng rê chuột thì focus không nằm trong menu → nghe Escape ở cả trang.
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
      className="nav-group"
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
        className={`nav-link nav-group-btn${active ? " active" : ""}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => (hovering.current ? true : !o))}
      >
        {t(group)}
        <PiCaretDown className="nav-caret" aria-hidden="true" />
      </button>
      {open && (
        <ul id={menuId} className="nav-menu glass is-solid">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.to === "/sinh-hoat"} className="nav-link">
                {t(item.label)}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Thanh điều hướng dạng viên kính nổi: nền kính đặc dần khi cuộn, ẩn khi cuộn xuống,
 * hiện lại khi cuộn lên. Mục đang xem có viên sáng (CSS .nav-link.active); thanh tiến độ cuộn là CSS thuần.
 */
export default function Nav() {
  const [theme, toggleTheme] = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const isEn = getLang() === "en";
  const { general, navItems, givingPage } = content;
  const visibleNav = expandActivities(
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav,
    activityList(),
  );

  // Một listener thụ động, gộp theo khung hình; setState chỉ đổi khi cờ đổi giá trị.
  useEffect(() => {
    let prev = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      if (y !== prev) setHidden(y > 320 && y > prev);
      prev = y;
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header className={`nav${scrolled ? " is-scrolled" : ""}${hidden ? " is-hidden" : ""}`}>
      <div className="nav-progress" />
      <nav className="nav-pill glass" aria-label={t("Điều hướng chính")}>
        <Link className="nav-brand" to="/" aria-label={t("{name} — Trang chủ", { name: `${general.brand} ${general.brandCity}` })}>
          <img src={logoImg} alt="" />
          <span>
            {general.brand}
            <em>{general.brandCity}</em>
          </span>
        </Link>

        <ul className="nav-links">
          {groupNav(visibleNav).map(({ group, items }) =>
            group ? (
              <NavGroup key={group} group={group} items={items} />
            ) : (
              <li key={items[0].to}>
                <NavLink to={items[0].to} className="nav-link">
                  {t(items[0].label)}
                </NavLink>
              </li>
            ),
          )}
        </ul>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={t("Chuyển chế độ sáng/tối")}
            title={t("Chuyển chế độ sáng/tối")}
          >
            {theme === "light" ? <PiMoon /> : <PiSun />}
          </button>
          <button
            type="button"
            className="icon-btn lang-btn"
            onClick={() => setLang(isEn ? "vi" : "en")}
            aria-label={isEn ? t("Chuyển sang tiếng Việt") : t("Chuyển sang tiếng Anh")}
            title={isEn ? t("Chuyển sang tiếng Việt") : t("Chuyển sang tiếng Anh")}
          >
            {isEn ? "VI" : "EN"}
          </button>
          {givingPage?.showInNav !== false && (
            <NavLink className="btn btn-glass btn-sm nav-give" to="/dang-hien" aria-label={t("Dâng hiến")} title={t("Dâng hiến")}>
              <PiHandHeart aria-hidden="true" />
              <span>{t("Dâng hiến")}</span>
            </NavLink>
          )}
          <Link className="btn btn-sun btn-sm nav-cta" to="/sinh-hoat">
            {t("Tham gia")}
            <PiArrowRight aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
