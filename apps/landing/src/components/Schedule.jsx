import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiClock } from "react-icons/pi";
import { cardImages, imageUrl, loadImages } from "../lib/gallery.js";
import { iconFor } from "../lib/icons.js";
import { content, heroImage } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import EmptyState from "./EmptyState.jsx";

const defaultScheduleLink = (what = "", main = false) => {
  const w = what.toLowerCase();
  if (main || w.includes("thờ phượng")) return "/sinh-hoat";
  if (w.includes("kinh thánh")) return "/bai-giang";
  if (w.includes("thăm viếng")) return "/muc-vu";
  if (w.includes("cầu nguyện") || w.includes("điều hành")) return "/gioi-thieu";
  if (w.includes("tập hát") || w.includes("hát")) return "/video";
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
            <span className="eyebrow">Lịch sinh hoạt hằng tuần</span>
            <h2>
              <Rich text={home.scheduleTitle} />
            </h2>
            <p className="sub">{home.scheduleLead}</p>
          </div>
          <Link className="btn ghost" to="/sinh-hoat">
            Xem chi tiết sinh hoạt <PiArrowRight size={16} />
          </Link>
        </div>

        {schedule.length === 0 ? (
          <EmptyState
            icon="default"
            compact
            title="Chưa có lịch sinh hoạt"
            description="Lịch sinh hoạt hằng tuần của Ban Thanh Niên sẽ sớm được cập nhật tại đây."
          />
        ) : (
          <div className="schedule-human-grid">
            {schedule.map((s, i) => {
              const Icon = iconFor(s.icon);
              const bgUrl = photos[i] ? imageUrl(photos[i], 1200) : heroImage();
              const target = String(s.link || "").trim() || defaultScheduleLink(s.what, s.main);
              const isExternal = /^https?:\/\//i.test(target);
              const inner = (
                <>
                  {bgUrl && (
                    <span className="schedule-photo-bg" aria-hidden="true">
                      <img src={bgUrl} alt="" loading="lazy" decoding="async" />
                    </span>
                  )}
                  <div className="schedule-photo-scrim" aria-hidden="true" />

                  <div className="schedule-photo-top">
                    <span className="schedule-day-pill">{s.day}</span>
                    {s.main && (
                      <span className="live-chip">
                        <span className="live-dot" /> Nhóm chính hằng tuần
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
                      Xem chi tiết <PiArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </>
              );

              if (isExternal) {
                return (
                  <a
                    key={i}
                    href={target}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`schedule-photo-card is-link${s.main ? " is-featured" : ""}`}
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <Link
                  key={i}
                  to={target}
                  className={`schedule-photo-card is-link${s.main ? " is-featured" : ""}`}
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
