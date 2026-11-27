import { Fragment } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiCalendarBlank, PiMapPin } from "react-icons/pi";
import { content, heroImage } from "../lib/siteContent.js";
import { parseRich } from "../lib/rich.jsx";
import logoImg from "../assets/logobtnsg.webp";

/** Giữ tương thích import ở PageHero hoặc các trang con. */
export function HeroWords({ text, className = "" }) {
  return <span className={className}>{text}</span>;
}

/** Một dòng tiêu đề rõ ràng: chữ thường kết hợp cụm nhấn màu chủ đạo, bỏ token ảnh thừa giữa chữ. */
function HeroLine({ text }) {
  const parts = parseRich(text).filter((part) => !part.token && (!part.text || part.text.trim()));
  return (
    <span className="hero-line">
      {parts.map((part, i) => {
        const label = (part.hl ?? part.text ?? "").trim();
        if (!label) return null;
        return (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className={part.hl ? "text-sun" : ""}>{label}</span>
          </Fragment>
        );
      })}
    </span>
  );
}

/**
 * Hero Trang chủ: hỗ trợ 5 preset giao diện (split, cover, centered, warm, minimal).
 */
export default function Hero() {
  const { hero, general, church } = content;
  const photo = heroImage();
  const theme = hero.heroTheme || "split";
  // Chỉ dựng cột ảnh khi preset có ảnh và đường dẫn ảnh không rỗng.
  const showVisual = Boolean(photo) && theme !== "cover" && theme !== "minimal";

  return (
    <header className={`hero hero-human hero-theme--${theme}`}>
      {theme === "cover" && photo && (
        <div className="hero-cover-bg" aria-hidden="true">
          <img src={photo} alt="" fetchPriority="high" />
          <span className="hero-cover-scrim" />
        </div>
      )}

      <div className={`wrap hero-grid${showVisual ? " has-visual" : ""}`}>
        <div className="hero-copy">
          <p className="hero-org">
            <img src={logoImg} alt="" />
            <span>{hero.org}</span>
          </p>

          <h1 className="hero-title hero-title-clean">
            <HeroLine text={hero.line1} /> <HeroLine text={hero.line2} />
          </h1>

          <p className="hero-lead hero-lead-clean">{hero.lead}</p>

          <div className="hero-actions hero-actions-clean">
            <Link className="btn btn-sun" to="/sinh-hoat">
              <span>{hero.ctaPrimary}</span>
              <span className="btn-icon">
                <PiArrowRight />
              </span>
            </Link>
            <Link className="btn btn-glass" to="/gioi-thieu">
              <span>{hero.ctaSecondary}</span>
            </Link>
          </div>

          <div className="hero-quick-facts">
            {general?.meeting && (
              <span>
                <PiCalendarBlank aria-hidden="true" />
                {general.meeting}
              </span>
            )}
            {church?.room && (
              <span>
                <PiMapPin aria-hidden="true" />
                {church.room}
              </span>
            )}
          </div>
        </div>

        {showVisual && (
          <div className="hero-visual">
            <figure className="hero-photo-card">
              <img src={photo} alt={hero.imageAlt || hero.org} fetchPriority="high" />
            </figure>
          </div>
        )}
      </div>
    </header>
  );
}
