import { useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiPlayFill, PiVideoCamera } from "react-icons/pi";
import { parseVideoEmbed } from "@btnsg/shared";
import { formatNewsDate } from "../lib/news.js";
import { useSiteContent } from "../lib/siteContent.js";
import ShareBar from "./ShareBar.jsx";

import { t } from "../lib/i18n.js";
export default function HomeVideos() {
  const content = useSiteContent();
  const [playingId, setPlayingId] = useState(null);

  const rawList = Array.isArray(content.videos) ? content.videos : [];
  const published = rawList
    .filter((v) => v.published !== false)
    .map((v, idx) => ({
      id: String(v.id || `vid-${idx}`),
      title: String(v.title || ""),
      url: String(v.url || ""),
      category: String(v.category || "Video"),
      date: String(v.date || ""),
      description: String(v.description || ""),
      featured: Boolean(v.featured),
      embed: parseVideoEmbed(String(v.url || "")),
    }))
    .filter((v) => v.embed && v.title);

  if (published.length === 0) return null;

  const sorted = [
    ...published.filter((v) => v.featured),
    ...published.filter((v) => !v.featured),
  ].slice(0, 3);

  const lead = sorted[0];
  const rest = sorted.slice(1);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://btnsg-landing.pages.dev";
  const leadPath = `/video/${lead.id}`;

  return (
    <section className="section wrap editorial-section" aria-labelledby="home-videos-title">
      <div className="section-split-head">
        <div>
          <h2 id="home-videos-title">{t("Nhìn lại những khoảnh khắc sống động")}</h2>
          <p className="sub">
            {t("Thờ phượng Chúa Nhật, các kỳ bồi linh, lời chứng thanh niên và hành trình phục vụ cộng đồng.")}
          </p>
        </div>
        <Link className="btn ghost" to="/video">
          {t("Xem thư viện Video")} <PiArrowRight size={16} />
        </Link>
      </div>

      <div className={`home-videos-layout${rest.length === 0 ? " is-single" : ""}`}>
        <article className="video-spotlight-card">
          <div className={`video-stage${lead.embed.aspect === "9/16" ? " is-vertical" : ""}`}>
            {playingId === lead.id || !lead.embed.thumbnailUrl ? (
              <iframe
                src={lead.embed.embedUrl}
                title={lead.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
              />
            ) : (
              <button
                type="button"
                className="video-poster-btn"
                onClick={() => setPlayingId(lead.id)}
                aria-label={t("Phát video {title}", { title: lead.title })}
              >
                <img src={lead.embed.thumbnailUrl} alt={lead.title} loading="lazy" />
                <span className="video-poster-play">
                  <PiPlayFill size={26} />
                </span>
                <span className="video-poster-tag">
                  <PiVideoCamera size={14} /> {lead.embed.platformLabel}
                </span>
              </button>
            )}
          </div>

          <div className="video-card-info">
            <div className="video-card-meta">
              <span className="pill">{t(lead.category)}</span>
              {lead.date && <span>{formatNewsDate(lead.date) || lead.date}</span>}
            </div>
            <h3>
              <Link to={leadPath} className="video-card-title-link">
                {lead.title}
              </Link>
            </h3>
            {lead.description && <p>{lead.description}</p>}
            <div className="video-card-foot">
              <ShareBar
                compact
                url={`${origin}${leadPath}`}
                title={lead.title}
                description={lead.description}
              />
              <Link to={leadPath} className="video-card-open">
                {t("Xem toàn trang & mô tả")} <PiArrowRight size={15} />
              </Link>
            </div>
          </div>
        </article>

        {rest.length > 0 && (
          <div className="home-videos-side">
            {rest.map((item) => {
              const itemPath = `/video/${item.id}`;
              return (
                <Link key={item.id} to={itemPath} className="video-side-card video-side-link">
                  <div className="video-stage">
                    {item.embed.thumbnailUrl ? (
                      <div className="video-poster-btn">
                        <img src={item.embed.thumbnailUrl} alt={item.title} loading="lazy" />
                        <span className="video-poster-play is-sm">
                          <PiPlayFill size={20} />
                        </span>
                      </div>
                    ) : (
                      <div className="video-poster-fallback">
                        <span className="video-poster-play is-sm">
                          <PiPlayFill size={20} />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="video-side-body">
                    <span className="video-side-cat">{t(item.category)}</span>
                    <h4>{item.title}</h4>
                    {item.description && <p>{item.description}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
