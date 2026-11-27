import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiMagnifyingGlass, PiPlayFill, PiVideoCamera } from "react-icons/pi";
import { parseVideoEmbed } from "@btnsg/shared";
import EmptyState from "../components/EmptyState.jsx";
import PageHero from "../components/PageHero.jsx";
import ShareBar from "../components/ShareBar.jsx";
import { formatNewsDate } from "../lib/news.js";
import { useSiteContent } from "../lib/siteContent.js";

import { t } from "../lib/i18n.js";
export default function Videos() {
  const content = useSiteContent();
  const page = content.videosPage || {};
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
          featured: Boolean(v.featured),
          embed: parseVideoEmbed(String(v.url || "")),
        }))
        .filter((v) => v.embed && v.title),
    [rawVideos],
  );

  const categories = useMemo(
    () => ["Tất cả", ...new Set(videos.map((v) => v.category))],
    [videos],
  );

  const [activeCategory, setActiveCategory] = useState("Tất cả");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (activeCategory !== "Tất cả" && v.category !== activeCategory) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
  }, [videos, activeCategory, search]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://btnsg-landing.pages.dev";

  return (
    <>
      <PageHero
        title={page.pageTitle || t("Thư viện Video")}
        lead={page.pageLead || t("Những khoảnh khắc thờ phượng, lời chứng và sinh hoạt của Ban Thanh Niên HTTL Sài Gòn.")}
        image={page.pageImage}
        theme={page.pageHeroTheme}
      />

      <section className="section wrap">
        {videos.length > 0 && (
          <div className="video-filter-bar">
            <div className="video-filter-chips" role="tablist" aria-label={t("Lọc theo chuyên mục")}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`tag-pill${activeCategory === cat ? " is-active" : ""}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat === "Tất cả" ? t("Tất cả") : cat}
                </button>
              ))}
            </div>

            <label className="news-search-wrap">
              <PiMagnifyingGlass size={16} aria-hidden="true" />
              <input
                type="search"
                className="news-search-input"
                placeholder={t("Tìm video…")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon="sermon"
            eyebrow={t("Thư viện Video")}
            title={videos.length === 0 ? t("Chưa có video nào được đăng tải") : t("Không tìm thấy video phù hợp")}
            description={
              videos.length === 0
                ? t("Ban Điều Hành sẽ cập nhật các video thờ phượng, lời chứng và dã ngoại tại đây sớm nhất.")
                : t("Thử chọn chuyên mục khác hoặc xóa từ khóa tìm kiếm.")
            }
          />
        ) : (
          <div className="videos-public-grid">
            {filtered.map((item) => {
              const detailPath = `/video/${item.id}`;
              const dateLabel = item.date ? formatNewsDate(item.date) || item.date : "";
              return (
                <article id={`v-${item.id}`} key={item.id} className="video-public-card">
                  <Link
                    to={detailPath}
                    className="video-stage video-poster-link"
                    aria-label={t("Xem toàn trang video {title}", { title: item.title })}
                  >
                    {item.embed.thumbnailUrl ? (
                      <div className="video-poster-btn">
                        <img src={item.embed.thumbnailUrl} alt={item.title} loading="lazy" />
                        <span className="video-poster-play">
                          <PiPlayFill size={24} />
                        </span>
                        <span className="video-poster-tag">
                          <PiVideoCamera size={14} /> {item.embed.platformLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="video-poster-fallback">
                        <span className="video-poster-play">
                          <PiPlayFill size={24} />
                        </span>
                        <span className="video-poster-tag">
                          <PiVideoCamera size={14} /> {item.embed.platformLabel}
                        </span>
                      </div>
                    )}
                  </Link>

                  <div className="video-card-info">
                    <div className="video-card-meta">
                      <span className="pill">{item.category}</span>
                      {dateLabel && <span>{dateLabel}</span>}
                    </div>
                    <h3>
                      <Link to={detailPath} className="video-card-title-link">
                        {item.title}
                      </Link>
                    </h3>
                    {item.description && <p className="video-card-desc-clamp">{item.description}</p>}

                    <div className="video-card-foot">
                      <ShareBar
                        compact
                        url={`${origin}${detailPath}`}
                        title={item.title}
                        description={item.description}
                      />
                      <Link to={detailPath} className="video-card-open">
                        {t("Xem toàn trang")} <PiArrowRight size={15} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
