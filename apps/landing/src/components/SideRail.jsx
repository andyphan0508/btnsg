import { useEffect, useId, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  PiArrowRight,
  PiBookOpenText,
  PiBooks,
  PiCalendarDots,
  PiCaretDown,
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

/**
 * Nhóm (Bài đọc, Hoạt động): bấm để xổ / thu các mục con ngay bên dưới (accordion), mỗi lần mở một nhóm.
 * Mục con của nhóm đang mở luôn chiếm chỗ (thu gọn chỉ còn chấm) → rê chuột mở rộng thanh không làm các mục nhảy chỗ.
 */
function RailGroup({ group, items, open, onToggle }) {
  const { pathname } = useLocation();
  const listId = useId();
  const Icon = GROUP_ICONS[group] ?? ICONS[items[0].to] ?? PiDotOutline;
  const hasActive = items.some((item) => isIn(pathname, item.to));
  // Nhóm thu lại mà chứa trang đang xem → tô đậm nút nhóm; đang mở thì để mục con tự tô.
  const state = hasActive ? (open ? " has-active" : " active") : "";

  return (
    <li className={`srail-group${open ? " is-open" : ""}`}>
      <button type="button" className={`srail-item${state}`} aria-expanded={open} aria-controls={listId} onClick={onToggle}>
        <Icon className="srail-icon" aria-hidden="true" />
        <span className="srail-label">{t(group)}</span>
        <PiCaretDown className="srail-caret" aria-hidden="true" />
      </button>
      {/* inert khi thu lại: mục con ẩn không nhận Tab / trình đọc màn hình. */}
      <div className="srail-acc" id={listId} inert={open ? undefined : ""}>
        <ul className="srail-acc-list">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === "/sinh-hoat"}
                className="srail-sub"
                title={t(item.desc ?? DESCS[item.to] ?? item.label)}
              >
                <span className="srail-dot" aria-hidden="true" />
                <span className="srail-label">{t(item.label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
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
  const { pathname } = useLocation();
  const visibleNav = expandActivities(
    Array.isArray(navItems) && navItems.length > 0 ? navItems.filter((item) => item.visible !== false && item.to) : nav,
    activityList(),
  );
  const groups = groupNav(visibleNav);
  // Nhóm chứa trang đang xem mở sẵn; đổi sang trang thuộc nhóm khác thì nhóm đó mở.
  const currentGroup = groups.find((g) => g.group && g.items.some((item) => isIn(pathname, item.to)))?.group ?? null;
  const [openGroup, setOpenGroup] = useState(currentGroup);
  useEffect(() => {
    if (currentGroup) setOpenGroup(currentGroup);
  }, [currentGroup]);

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
        {groups.map(({ group, items }) => {
          if (group) {
            return (
              <RailGroup
                key={group}
                group={group}
                items={items}
                open={openGroup === group}
                onToggle={() => setOpenGroup((g) => (g === group ? null : group))}
              />
            );
          }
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
