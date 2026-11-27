import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowUpRight, PiImages, PiMusicNotes, PiNewspaper } from "react-icons/pi";
import MediaTile from "./MediaTile.jsx";
import { iconFor } from "../lib/icons.js";
import { content } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import { loadImages, pickImages } from "../lib/gallery.js";

import { t } from "../lib/i18n.js";
// Thứ Hai → Chúa Nhật; ngày có trong lịch tuần được thắp sáng.
const WEEK = [
  ["T2", "thứ hai", "monday"],
  ["T3", "thứ ba", "tuesday"],
  ["T4", "thứ tư", "wednesday"],
  ["T5", "thứ năm", "thursday"],
  ["T6", "thứ sáu", "friday"],
  ["T7", "thứ bảy", "saturday"],
  ["CN", "chúa nhật", "sunday"],
];

const Arrow = () => (
  <span className="bento-arrow" aria-hidden="true">
    <PiArrowUpRight />
  </span>
);

/**
 * Lưới bento 4 cột, xếp dày (dense): 2×2 + 2×1 + 1×1 + 1×1 + 4×1 = 12 ô = 4 × 3, không khoảng trống.
 */
export default function Bento() {
  const [photos, setPhotos] = useState([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const { home, themeYear, ministries, schedule, general } = content;
  const meetingDays = new Set(schedule.map((s) => s.day.trim().toLowerCase()));

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((all) => alive && setPhotos(pickImages(all, "home-bento", 4)))
      .catch(() => {})
      .finally(() => alive && setPhotosLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="section">
      <div className="wrap">
        <header className="sec-head">
          <h2>
            <Rich text={home.bentoTitle} />
          </h2>
          <p className="lead">{home.bentoLead}</p>
        </header>

        <div className="bento">
          <Link to="/chu-de" className="bento-card glass bento-theme sfx-rise">
            <h3>{themeYear.eyebrow}</h3>
            <p className="bento-theme-title">{themeYear.title}</p>
            <p className="bento-verse">
              “{themeYear.excerpt}”<cite>{themeYear.ref}</cite>
            </p>
            <span className="bento-pill">
              <PiMusicNotes /> {themeYear.song}
            </span>
            <Arrow />
          </Link>

          <Link
            to="/sinh-hoat"
            className="bento-card glass bento-schedule sfx-rise"
            style={{ "--i": 1 }}
          >
            <h3>{t("Lịch sinh hoạt")}</h3>
            <p className="bento-big">{general.meeting}</p>
            <p className="bento-note">{home.bentoScheduleNote}</p>
            <div className="bento-week" aria-hidden="true">
              {WEEK.map(([day, name, nameEn]) => (
                <span className={meetingDays.has(name) || meetingDays.has(nameEn) ? "is-on" : undefined} key={day}>
                  {t(day)}
                </span>
              ))}
            </div>
            <Arrow />
          </Link>

          <Link
            to="/muc-vu"
            className="bento-card glass bento-ministry sfx-rise"
            style={{ "--i": 2 }}
          >
            <div className="bento-icons" aria-hidden="true">
              {ministries.map((m, i) => {
                const Icon = iconFor(m.icon);
                return (
                  <span key={i} style={{ "--i": i }}>
                    <Icon />
                  </span>
                );
              })}
            </div>
            <h3>{t("Mục vụ")}</h3>
            <p className="bento-mid">{t("{count} mảng phục vụ", { count: ministries.length })}</p>
            <Arrow />
          </Link>

          <Link
            to="/tin-tuc"
            className="bento-card glass bento-news sfx-rise"
            style={{ "--i": 3 }}
          >
            <PiNewspaper className="bento-news-icon" aria-hidden="true" />
            <h3>{t("Tin tức")}</h3>
            <p className="bento-mid">{home.bentoNews}</p>
            <Arrow />
          </Link>

          <Link to="/thu-vien" className="bento-card glass bento-gallery sfx-rise">
            <div className="bento-gallery-copy">
              <h3>{t("Thư viện ảnh")}</h3>
              <p className="bento-big">{home.bentoGalleryTitle}</p>
              <p className="bento-note">{home.bentoGalleryNote}</p>
            </div>
            <div className="bento-fan" aria-hidden="true">
              {photos.length > 0 ? (
                photos.map((image, i) => (
                  <div className="bento-fan-card" style={{ "--i": i }} key={image.id}>
                    <MediaTile image={image} width={500} />
                  </div>
                ))
              ) : photosLoaded ? (
                <div className="bento-fan-empty">
                  <PiImages />
                  <span>{t("Khoảnh khắc mới sắp được cập nhật")}</span>
                </div>
              ) : null}
            </div>
            <Arrow />
          </Link>
        </div>
      </div>
    </section>
  );
}
