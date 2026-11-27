import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { PiArrowRight, PiMoon, PiSun } from "react-icons/pi";
import { nav } from "../lib/nav.js";
import { content } from "../lib/siteContent.js";
import { useTheme } from "../lib/theme.js";
import logoImg from "../assets/logobtnsg.webp";

import { t, getLang, setLang } from "../lib/i18n.js";
/**
 * Thanh điều hướng dạng viên kính nổi: nền kính đặc dần khi cuộn, ẩn khi cuộn xuống,
 * hiện lại khi cuộn lên. Mục đang xem có viên sáng (CSS .nav-link.active); thanh tiến độ cuộn là CSS thuần.
 */
export default function Nav() {
  const [theme, toggleTheme] = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const isEn = getLang() === "en";
  const { general, navItems } = content;
  const visibleNav =
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav;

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
          {visibleNav.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className="nav-link">
                {t(item.label)}
              </NavLink>
            </li>
          ))}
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
          <Link className="btn btn-sun btn-sm nav-cta" to="/sinh-hoat">
            {t("Tham gia")}
            <PiArrowRight aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
