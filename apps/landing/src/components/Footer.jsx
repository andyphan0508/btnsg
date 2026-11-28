import { extProps } from "../lib/links.js";
import { Link } from "react-router-dom";
import { PiArrowUp, PiArrowUpRight, PiChatCircleDots } from "react-icons/pi";
import PushToggle from "./PushToggle.jsx";
import { groupNav, nav } from "../lib/nav.js";
import { iconFor } from "../lib/icons.js";
import { content } from "../lib/siteContent.js";
import { openContactPanel } from "../lib/contact.js";
import { scrollToTop } from "../lib/scroll.js";
import logoImg from "../assets/logobtnsg.webp";

import { t } from "../lib/i18n.js";
export default function Footer() {
  const { general, links, church, navItems } = content;
  // Liệt kê phẳng nhưng theo đúng thứ tự menu (mục cùng nhóm đứng cạnh nhau).
  const visibleNav = groupNav(
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav,
  ).flatMap((entry) => entry.items);

  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <div className="footer-brand-head">
            <img src={logoImg} alt="" className="footer-logo" />
            <strong>
              {general.brand} {general.brandCity}
            </strong>
          </div>
          <p>{general.footerAbout}</p>
          <p className="footer-mission">{general.mission}</p>
        </div>

        <nav className="footer-col" aria-label={t("Khám phá")}>
          <h3>{t("Khám phá")}</h3>
          <ul>
            {visibleNav.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{t(item.label)}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="footer-col">
          <h3>{t("Kết nối")}</h3>
          <ul>
            {links.map((l, i) => {
              const Icon = iconFor(l.icon);
              return (
                <li key={i}>
                  <a href={l.href} {...extProps(l.href)} aria-label={l.label}>
                    <Icon aria-hidden="true" />
                    {l.short}
                    <PiArrowUpRight className="footer-ext" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={openContactPanel}>
                <PiChatCircleDots aria-hidden="true" />
                {t("Nhắn tin cho Ban")}
              </button>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h3>{t("Ghé thăm")}</h3>
          <p className="footer-visit">
            <strong>{general.meeting}</strong>
            {church.room}
          </p>
          <PushToggle />
        </div>
      </div>

      <div className="wrap footer-bottom">
        <p>
          © {new Date().getFullYear()} {general.brand} {general.brandCity}.
        </p>
        <button type="button" className="btn btn-glass btn-sm" onClick={() => scrollToTop({ smooth: true })}>
          {t("Lên đầu trang")}
          <PiArrowUp aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
}
