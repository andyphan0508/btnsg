import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import {
  PiArrowLeft,
  PiArrowUpRight,
  PiCalendarBlank,
  PiPlayFill,
  PiVideoCamera,
} from "react-icons/pi";
import { parseVideoEmbed } from "@btnsg/shared";
import EmptyState from "../components/EmptyState.jsx";
import ShareBar from "../components/ShareBar.jsx";
import { formatNewsDate } from "../lib/news.js";
import { useSiteContent } from "../lib/siteContent.js";

import { t, getLang } from "../lib/i18n.js";
export default function VideoDetail() {
  const { videoId } = useParams();
  const content = useSiteContent();
  const rawVideos = Array.isArray(content.videos) ? content.videos : [];

  const videos = useMemo(
    () =>
      rawVideos
        .filter((v) => v.published !== false)
        .map((v, idx) => ({
          id: String(v.id || `vid-${idx}`),
          title: String(v.title || ""),
          url: String(v.url || ""),
          category: String(v.category || "Video"),
          date: String(v.date || ""),
          description: String(v.description || ""),
          embed: parseVideoEmbed(String(v.url || "")),
        }))
        .filter((v) => v.embed && v.title),
    [rawVideos],
  );

  const video = videos.find((v) => v.id === videoId);
  // Cùng chuyên mục trước, rồi theo ngày mới nhất.
  const related = video
    ? videos
        .filter((v) => v.id !== videoId)
        .sort(
          (a, b) =>
            Number(b.category === video.category) - Number(a.category === video.category) ||
            b.date.localeCompare(a.date),
        )
        .slice(0, 3)
    : [];
  const siteTitle = content.general?.seoTitle || t("Ban Thanh Niên HTTL Sài Gòn");

  useEffect(() => {
    document.title = video ? `${video.title} — Video — ${siteTitle}` : `Video — ${siteTitle}`;
    return () => {
      document.title = siteTitle;
    };
  }, [video, siteTitle, getLang()]);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  if (!video) {
    return (
      <main className="wrap video-detail-page">
        <EmptyState
          icon="sermon"
          eyebrow="Video"
          title={t("Không tìm thấy video này")}
          description={t("Video có thể đã được ẩn hoặc đường dẫn không còn tồn tại.")}
          action={{ label: t("Xem tất cả video"), to: "/video", icon: "back" }}
        />
      </main>
    );
  }

  const dateLabel = video.date ? formatNewsDate(video.date) || video.date : "";
  const isVertical = video.embed.aspect === "9/16";

  return (
    <main className="wrap video-detail-page">
      <div className="video-detail-top">
        <Link to="/video" className="chip">
          <PiArrowLeft aria-hidden="true" />
          <span>{t("Tất cả Video")}</span>
        </Link>
      </div>

      <section className={`video-detail-player${isVertical ? " is-vertical" : ""}`}>
        <iframe
          src={video.embed.embedUrl}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </section>

      <p className="video-detail-top">
        <a
          href={video.embed.canonicalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="chip video-ext-link"
        >
          <span>{t("Mở trên {platform}", { platform: video.embed.platformLabel })}</span>
          <PiArrowUpRight size={14} aria-hidden="true" />
        </a>
      </p>

      <article className="video-detail-card">
        <div className="video-detail-meta">
          <span className="pill">{t(video.category)}</span>
          <span className="chip">
            <PiVideoCamera size={14} aria-hidden="true" />
            <span>{video.embed.platformLabel}</span>
          </span>
          {dateLabel && (
            <span className="chip">
              <PiCalendarBlank size={14} aria-hidden="true" />
              <span>{dateLabel}</span>
            </span>
          )}
          {getLang() === "en" && <span className="lang-note">{t("Nội dung bằng tiếng Việt")}</span>}
        </div>

        <h1 className="video-detail-title">{video.title}</h1>

        <div className="video-detail-desc">
          {video.description ? video.description : t("Video được chia sẻ bởi Ban Thanh Niên HTTL Sài Gòn.")}
        </div>

        <div className="video-detail-share">
          <ShareBar
            url={shareUrl}
            title={video.title}
            description={video.description}
            label={t("Chia sẻ video này")}
          />
        </div>
      </article>

      {related.length > 0 && (
        <section className="video-related-section" aria-labelledby="related-videos-title">
          <h2 id="related-videos-title">{t("Video khác từ Ban Thanh Niên")}</h2>
          <div className="video-related-grid">
            {related.map((item) => (
              <Link key={item.id} to={`/video/${item.id}`} className="video-public-card video-related-card">
                <div className="video-stage">
                  {item.embed.thumbnailUrl ? (
                    <div className="video-poster-btn">
                      <img src={item.embed.thumbnailUrl} alt={item.title} loading="lazy" />
                      <span className="video-poster-play is-sm">
                        <PiPlayFill size={18} />
                      </span>
                      <span className="video-poster-tag">
                        <PiVideoCamera size={13} /> {item.embed.platformLabel}
                      </span>
                    </div>
                  ) : (
                    <div className="video-poster-fallback">
                      <span className="video-poster-play is-sm">
                        <PiPlayFill size={18} />
                      </span>
                      <span className="video-poster-tag">
                        <PiVideoCamera size={13} /> {item.embed.platformLabel}
                      </span>
                    </div>
                  )}
                </div>
                <div className="video-card-info">
                  <div className="video-card-meta">
                    <span className="pill">{t(item.category)}</span>
                    {item.date && <span>{formatNewsDate(item.date) || item.date}</span>}
                  </div>
                  <h3>{item.title}</h3>
                </div>
              </Link>
            ))}
          </div>
          <div className="related-links">
            <Link to="/bai-giang" className="chip">{t("Bài giảng")}</Link>
          </div>
        </section>
      )}
    </main>
  );
}
