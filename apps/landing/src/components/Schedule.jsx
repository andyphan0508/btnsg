import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiClock } from "react-icons/pi";
import { cardImages, imageProps, loadImages } from "../lib/gallery.js";
import { iconFor } from "../lib/icons.js";
import { content, heroImage } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import { normLink, extProps } from "../lib/links.js";
import EmptyState from "./EmptyState.jsx";

import { t } from "../lib/i18n.js";
const defaultScheduleLink = (what = "", main = false) => {
  const w = what.toLowerCase();
  if (main || w.includes("thờ phượng") || w.includes("worship")) return "/sinh-hoat";
  if (w.includes("kinh thánh") || w.includes("bible")) return "/bai-giang";
  if (w.includes("thăm viếng") || w.includes("visit")) return "/muc-vu";
  if (w.includes("cầu nguyện") || w.includes("điều hành") || w.includes("prayer") || w.includes("board")) return "/gioi-thieu";
  if (w.includes("hát") || w.includes("sing") || w.includes("choir")) return "/video";
  return "/sinh-hoat";
};

/**
 * Lịch sinh hoạt tuần dạng lưới mở: buổi nhóm chính nổi bật đầu tiên, các nhóm khác xếp 2 cột song song
 * với ảnh nền thực tế toàn khung và đường dẫn điều hướng tới đúng trang đích của từng hoạt động.
 */
export default function Schedule() {
  const { home, schedule } = content;
  const [library, setLibrary] = useState([]);
  const photos = cardImages(schedule, library, { seed: "lich-sinh-hoat-tuan", fallback: true });

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((all) => alive && setLibrary(all))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="section editorial-section">
      <div className="wrap">
        <div className="section-split-head">
          <div>
            <h2>
              <Rich text={home.scheduleTitle} />
            </h2>
            <p className="sub">{home.scheduleLead}</p>
          </div>
          <Link className="btn ghost" to="/sinh-hoat">
            {t("Xem chi tiết sinh hoạt")} <PiArrowRight size={16} />
          </Link>
        </div>

        {schedule.length === 0 ? (
          <EmptyState
            icon="default"
            compact
            title={t("Chưa có lịch sinh hoạt")}
            description={t("Lịch sinh hoạt hằng tuần của Ban Thanh Niên sẽ sớm được cập nhật tại đây.")}
          />
        ) : (
          <div className="schedule-human-grid">
            {schedule.map((s, i) => {
              const Icon = iconFor(s.icon);
              const bg = photos[i] ? imageProps(photos[i], 1200, "(max-width: 900px) 92vw, 50vw") : { src: heroImage() };
              const { external: isExternal, href: target } = normLink(s.link || defaultScheduleLink(s.what, s.main));
              const inner = (
                <>
                  {bg.src && (
                    <span className="schedule-photo-bg" aria-hidden="true">
                      <img {...bg} alt="" loading="lazy" decoding="async" />
                    </span>
                  )}
                  <div className="schedule-photo-scrim" aria-hidden="true" />

                  <div className="schedule-photo-top">
                    <span className="schedule-day-pill">{s.day}</span>
                    {s.main && (
                      <span className="live-chip">
                        <span className="live-dot" /> {t("Nhóm chính hằng tuần")}
                      </span>
                    )}
                    <span className="schedule-photo-icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                  </div>

                  <div className="schedule-photo-content">
                    <div className="schedule-time-line">
                      <PiClock size={16} aria-hidden="true" />
                      <span>{s.time}</span>
                    </div>
                    <h3>{s.what}</h3>
                    <p>{s.note}</p>
                    <span className="schedule-card-arrow">
                      {t("Xem chi tiết")} <PiArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </>
              );

              if (isExternal) {
                return (
                  <a
                    key={i}
                    href={target}
                    {...extProps(target)}
                    className={`schedule-photo-card is-link${s.main ? " is-featured" : ""}${bg.src ? "" : " no-photo"}`}
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <Link
                  key={i}
                  to={target}
                  className={`schedule-photo-card is-link${s.main ? " is-featured" : ""}${bg.src ? "" : " no-photo"}`}
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
