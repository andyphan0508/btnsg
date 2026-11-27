import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { PiArrowRight, PiMoon, PiSun } from "react-icons/pi";
import { nav } from "../lib/nav.js";
import { content } from "../lib/siteContent.js";
import { useTheme } from "../lib/theme.js";
import logoImg from "../assets/logobtnsg.webp";

/**
 * Thanh điều hướng dạng viên kính nổi: nền kính đặc dần khi cuộn, ẩn khi cuộn xuống,
 * hiện lại khi cuộn lên. Mục đang xem có "viên sáng" trượt theo (layoutId).
 */
export default function Nav() {
  const [theme, toggleTheme] = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  const { general, navItems } = content;
  const visibleNav =
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav;

  useMotionValueEvent(scrollY, "change", (y) => {
    setScrolled(y > 24);
    setHidden(y > 320 && y > (scrollY.getPrevious() ?? 0));
  });

  return (
    <header className={`nav${scrolled ? " is-scrolled" : ""}${hidden ? " is-hidden" : ""}`}>
      <motion.div className="nav-progress" style={{ scaleX: progress }} />
      <nav className="nav-pill glass" aria-label="Điều hướng chính">
        <Link className="nav-brand" to="/" aria-label={`${general.brand} ${general.brandCity} — Trang chủ`}>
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
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className="nav-link-active"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    {/* Giữ span để chữ nằm trên viên sáng đang chọn (z-index). */}
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Chuyển chế độ sáng/tối"
            title="Chuyển chế độ sáng/tối"
          >
            {theme === "light" ? <PiMoon /> : <PiSun />}
          </button>
          <Link className="btn btn-sun btn-sm nav-cta" to="/sinh-hoat">
            Tham gia
            <PiArrowRight aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
