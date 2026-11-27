import { Fragment } from "react";
import { PiArrowUpRight, PiBookOpenText, PiChatCircleDots, PiClock, PiMapPin } from "react-icons/pi";
import { content } from "../lib/siteContent.js";
import { parseRich } from "../lib/rich.jsx";
import { openContactPanel } from "../lib/contact.js";
import { mapLinks } from "../lib/map.js";

/** Lời mời cuối trang ấm áp, kết nối Chủ đề năm và thông tin giờ nhóm trực tiếp. */
export default function FinalCta() {
  const { home, general, church, themeYear } = content;
  const titleParts = parseRich(home.ctaTitle).filter((p) => !p.token && (!p.text || p.text.trim()));

  return (
    <section className="section wrap">
      <div className="final-invite-card">
        <div className="final-invite-copy">
          <span className="eyebrow">Hẹn gặp bạn Chúa Nhật này</span>
          <h2 className="final-invite-title">
            {titleParts.map((part, idx) => {
              const label = (part.hl ?? part.text ?? "").trim();
              if (!label) return null;
              return (
                <Fragment key={idx}>
                  {idx > 0 && " "}
                  <span className={part.hl ? "text-sun" : ""}>{label}</span>
                </Fragment>
              );
            })}
          </h2>

          <p className="final-invite-meta">
            <span>
              <PiClock aria-hidden="true" /> {general.meeting}
            </span>
            <span>
              <PiMapPin aria-hidden="true" /> {church.room} — {church.addressShort || church.name}
            </span>
          </p>

          <div className="final-actions final-invite-actions">
            <a
              className="btn btn-sun"
              href={mapLinks(church).directions}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Chỉ đường đến nhà thờ</span>
              <span className="btn-icon">
                <PiArrowUpRight />
              </span>
            </a>
            <button type="button" className="btn btn-glass" onClick={openContactPanel}>
              <PiChatCircleDots aria-hidden="true" />
              <span>Nhắn tin cho Ban</span>
            </button>
          </div>
        </div>

        {themeYear?.verse && (
          <blockquote className="final-verse-box">
            <span className="final-verse-label">
              <PiBookOpenText size={16} aria-hidden="true" />
              {themeYear.eyebrow || "Lời Chúa định hướng"}
            </span>
            <p className="final-verse-text">“{themeYear.verse}”</p>
            {themeYear.ref && <footer className="final-verse-ref">— {themeYear.ref}</footer>}
          </blockquote>
        )}
      </div>
    </section>
  );
}
