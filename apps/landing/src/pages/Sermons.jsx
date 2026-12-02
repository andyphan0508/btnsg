import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PiArrowLeft, PiArrowRight, PiBookOpenText, PiCalendarBlank, PiHeadphones, PiMagnifyingGlass, PiMicrophone, PiX } from "react-icons/pi";
import { getIsoWeekInfo, getWeekKey } from "@btnsg/shared";
import Markdown from "../components/Markdown.jsx";
import PageHero from "../components/PageHero.jsx";
import TagChips from "../components/TagChips.jsx";
import ShareBar from "../components/ShareBar.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Pagination, { usePaged } from "../components/Pagination.jsx";
import { ArticleSkeleton, SermonListSkeleton } from "../components/Skeleton.jsx";
import { formatNewsDate } from "../lib/news.js";
import { weekLabel } from "../lib/gallery.js";
import { content } from "../lib/siteContent.js";

import { t, getLang } from "../lib/i18n.js";
// Bài giảng = mục "Bài giảng" trong Sổ ghi chép của dashboard đã bật "Công khai trên website".
async function getJson(url) {
  const response = await fetch(url);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || t("Không tải được bài giảng."));
  return data;
}

// Danh sách bài giảng dùng chung cho trang danh sách & chi tiết (mở lại/quay lại không gọi lại mạng trong 60 giây).
let sermonsPromise = null;
let sermonsAt = 0;
export const loadSermonList = () => {
  if (!sermonsPromise || Date.now() - sermonsAt > 60_000) {
    sermonsAt = Date.now();
    sermonsPromise = getJson("/api/library?t=sermons").catch((err) => {
      sermonsPromise = null; // lỗi → lần sau thử lại
      throw err;
    });
  }
  return sermonsPromise;
};

const YOUTUBE = /(?:youtube\.com\/(?:watch\?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/;

const PAGE_LINK = /^https:\/\/(?:[\w-]+\.)*(?:drive\.google|docs\.google|dropbox|facebook|fb\.watch|zalo|spotify|soundcloud|vimeo|tiktok)\./i;

/** Nghe bài giảng: link YouTube → nhúng trình phát; file audio (kho ảnh hoặc link MP3) → <audio>. */
function SermonPlayer({ url, title }) {
  if (!url) return null;
  const youtubeId = url.match(YOUTUBE)?.[1];
  if (youtubeId) {
    return (
      <div className="sermon-player glass">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
          title={t("Video bài giảng: {title}", { title })}
          loading="lazy"
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  if (!/^https:\/\//i.test(url)) return null;
  // Link trang (Drive, Facebook, ...) không phát trực tiếp được → chỉ hiện nút mở link.
  if (PAGE_LINK.test(url)) {
    return (
      <p>
        <a className="btn btn-glass" href={url} target="_blank" rel="noopener noreferrer">
          {t("Mở link bài giảng")}
        </a>
      </p>
    );
  }
  return (
    <div className="sermon-player glass">
      <p className="sermon-player-label">
        <PiHeadphones aria-hidden="true" /> {t("Nghe bài giảng")}
      </p>
      <audio controls preload="metadata" src={url}>
        <a href={url}>{t("Tải audio bài giảng")}</a>
      </audio>
    </div>
  );
}

/** Thẻ bài giảng trong lưới (danh sách và "Bài giảng khác"). */
export function SermonCard({ sermon, index = 0 }) {
  return (
    <Link
        to={`/bai-giang/${sermon.id}`}
      className="news-card glass sfx-rise"
      style={{ "--i": index % 3 }}
    >
      <div className="news-body">
        <SermonMeta sermon={sermon} className="news-meta" />
        <h3 className="news-title">{sermon.title}</h3>
        {sermon.excerpt && (
          <p className="news-desc">
            {sermon.excerpt.length >= 195 ? `${sermon.excerpt}…` : sermon.excerpt}
          </p>
        )}
        <span className="news-more">
          {t("Đọc bài giảng")}
          <PiArrowRight aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** Ngày · người giảng · câu gốc — dùng chung cho thẻ và trang đọc. */
function SermonMeta({ sermon, className }) {
  return (
    <div className={className}>
      {sermon.date && (
        <span className="news-date">
          <PiCalendarBlank aria-hidden="true" />
          {formatNewsDate(sermon.date)}
        </span>
      )}
      {sermon.speaker && (
        <span className="news-date">
          <PiMicrophone aria-hidden="true" />
          {sermon.speaker}
        </span>
      )}
      {sermon.scripture && (
        <span className="news-date">
          <PiBookOpenText aria-hidden="true" />
          {sermon.scripture}
        </span>
      )}
      {sermon.audio_url && (
        <span className="news-date">
          <PiHeadphones aria-hidden="true" />
          {t("Có audio")}
        </span>
      )}
    </div>
  );
}

function SermonList() {
  const [sermons, setSermons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [weekFilter, setWeekFilter] = useState("");
  const [onlyAudio, setOnlyAudio] = useState(false);
  const [sortMode, setSortMode] = useState("newest");

  const loadSermons = () => {
    setLoading(true);
    setError(null);
    loadSermonList()
      .then((data) => setSermons(Array.isArray(data?.sermons) ? data.sermons : []))
      .catch((err) => setError(err.message || t("Không tải được danh sách bài giảng.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSermons();
  }, []);

  const weeks = useMemo(() => {
    const map = new Map();
    for (const s of sermons) {
      const info = getIsoWeekInfo(s.date);
      if (info && !map.has(info.key)) map.set(info.key, weekLabel(info));
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [sermons, getLang()]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sermons.filter((s) => {
      if (weekFilter && getWeekKey(s.date) !== weekFilter) return false;
      if (onlyAudio && !s.audio_url) return false;
      if (q && ![s.title, s.speaker, s.scripture, s.excerpt, ...(s.tags || [])].join(" ").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortMode === "oldest" ? (a.date || "").localeCompare(b.date || "") : (b.date || "").localeCompare(a.date || ""),
    );
  }, [sermons, query, weekFilter, onlyAudio, sortMode]);

  const { page, total, pageItems, setPage } = usePaged(filtered, {
    resetKey: [query.trim(), weekFilter, onlyAudio, sortMode].join("|"),
  });

  const onResetFilters = () => {
    setQuery("");
    setWeekFilter("");
    setOnlyAudio(false);
  };

  return (
    <>
      <PageHero
        title={content.sermonsPage.pageTitle}
        lead={content.sermonsPage.pageLead}
        image={content.sermonsPage.pageImage}
        theme={content.sermonsPage.pageHeroTheme}
      />
      <main className="section section-tight">
        <div className="wrap">
          {loading && <SermonListSkeleton />}
          {!loading && error && (
            <EmptyState
              icon="error"
              variant="error"
              eyebrow={t("Không thể kết nối")}
              title={t("Chưa tải được bài giảng")}
              description={error}
              action={{ label: t("Thử lại"), onClick: loadSermons, icon: "retry" }}
              secondaryAction={{ label: t("Về trang chủ"), to: "/" }}
            />
          )}
          {!loading && !error && sermons.length === 0 && (
            <EmptyState
              icon="sermons"
              eyebrow={t("Kho bài giảng")}
              title={t("Chưa có bài giảng nào được chia sẻ")}
              description={t("Các bài giảng và bản ghi âm trong các buổi nhóm Ban Thanh Niên sẽ sớm được cập nhật tại đây.")}
              action={{ label: t("Xem lịch sinh hoạt"), to: "/sinh-hoat", icon: "arrow" }}
              secondaryAction={{ label: t("Xem chủ đề năm"), to: "/chu-de" }}
            />
          )}

          {!loading && !error && sermons.length > 0 && (
            <>
              <div className="toolbar glass" id="sermon-list-top">
                <label className="search-box">
                  <PiMagnifyingGlass aria-hidden="true" />
                  <input
                    type="text"
                    placeholder={t("Tìm theo tựa đề, người giảng, câu Kinh Thánh…")}
                    aria-label={t("Tìm bài giảng")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery("")} aria-label={t("Xóa tìm kiếm")}>
                      <PiX />
                    </button>
                  )}
                </label>

                {weeks.length > 0 && (
                  <select
                    className="gallery-select"
                    aria-label={t("Lọc bài giảng theo tuần")}
                    value={weekFilter}
                    onChange={(e) => setWeekFilter(e.target.value)}
                  >
                    <option value="">{t("Mọi tuần")}</option>
                    {weeks.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  className="gallery-select"
                  aria-label={t("Sắp xếp bài giảng")}
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value)}
                >
                  <option value="newest">{t("Mới nhất")}</option>
                  <option value="oldest">{t("Cũ nhất")}</option>
                </select>

                <button
                  type="button"
                  className={`chip${onlyAudio ? " is-active" : ""}`}
                  aria-pressed={onlyAudio}
                  onClick={() => setOnlyAudio((v) => !v)}
                >
                  <PiHeadphones aria-hidden="true" />
                  <span>{t("Có audio")}</span>
                </button>
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  icon="search"
                  variant="search"
                  compact
                  title={t("Không tìm thấy bài giảng phù hợp")}
                  description={
                    query.trim()
                      ? t('Không có bài giảng nào khớp với từ khóa "{query}".', { query: query.trim() })
                      : t("Không có bài giảng nào khớp với bộ lọc hiện tại.")
                  }
                  action={{ label: t("Xóa bộ lọc"), onClick: onResetFilters }}
                />
              ) : (
                <>
                  <div className="news-grid news-grid-4">
                    {pageItems.map((sermon, i) => (
                      <SermonCard key={sermon.id} sermon={sermon} index={i} />
                    ))}
                  </div>
                  <Pagination page={page} total={total} onChange={setPage} scrollTo="sermon-list-top" />
                </>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

function SermonDetail({ id }) {
  const [sermon, setSermon] = useState(null);
  const [error, setError] = useState(null);
  const [all, setAll] = useState([]);

  useEffect(() => {
    loadSermonList()
      .then((data) => setAll(Array.isArray(data?.sermons) ? data.sermons : []))
      .catch(() => {});
  }, []);

  // 3 bài gần ngày nhất với bài đang xem.
  const nearby = useMemo(() => {
    if (!sermon) return [];
    const base = Date.parse(sermon.date) || 0;
    const dist = (s) => Math.abs((Date.parse(s.date) || 0) - base);
    return all
      .filter((s) => s.id !== sermon.id)
      .sort((a, b) => dist(a) - dist(b))
      .slice(0, 3);
  }, [all, sermon]);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const loadSermon = () => {
    setSermon(null);
    setError(null);
    getJson(`/api/library?t=sermons&id=${encodeURIComponent(id)}`)
      .then((data) => {
        if (!data?.sermon) throw new Error(t("Không tìm thấy bài giảng."));
        setSermon(data.sermon);
      })
      .catch((err) => setError(err.message || t("Không tải được bài giảng.")));
  };

  useEffect(() => {
    loadSermon();
  }, [id]);

  useEffect(() => {
    if (!sermon) return undefined;
    const previous = document.title;
    document.title = `${sermon.title} — ${t("Bài giảng")}`;
    return () => {
      document.title = previous;
    };
  }, [sermon, getLang()]);

  return (
    <main className="wrap article-page">
      {!sermon && !error && <ArticleSkeleton />}
      {error && (
        <EmptyState
          icon="error"
          variant="error"
          eyebrow={t("Không tìm thấy bài giảng")}
          title={t("Chưa thể mở bài giảng này")}
          description={error}
          action={{ label: t("Tất cả bài giảng"), to: "/bai-giang", icon: "back" }}
          secondaryAction={{ label: t("Thử lại"), onClick: loadSermon, icon: "retry" }}
        />
      )}

      {sermon && (
        <article className="article">
          <Link to="/bai-giang" className="chip">
            <PiArrowLeft aria-hidden="true" />
            <span>{t("Tất cả bài giảng")}</span>
          </Link>

          <header className="article-head">
            <SermonMeta sermon={sermon} className="article-meta" />
            {getLang() === "en" && <span className="lang-note">{t("Nội dung bằng tiếng Việt")}</span>}
            <h1 className="article-title">{sermon.title}</h1>
          </header>

          <SermonPlayer url={sermon.audio_url} title={sermon.title} />

          <Markdown content={sermon.content} />

          <TagChips tags={sermon.tags} />

          <footer className="article-foot">
            <Link to="/bai-giang" className="btn btn-glass">
              <PiArrowLeft aria-hidden="true" />
              <span>{t("Xem các bài giảng khác")}</span>
            </Link>
            <ShareBar
              url={shareUrl}
              title={sermon.title}
              description={[sermon.speaker, sermon.scripture].filter(Boolean).join(" · ")}
              label={t("Chia sẻ bài giảng")}
            />
          </footer>

          {nearby.length > 0 && (
            <section aria-labelledby="more-sermons">
              <h2 id="more-sermons">{t("Bài giảng khác")}</h2>
              <div className="news-grid">
                {nearby.map((s, i) => (
                  <SermonCard key={s.id} sermon={s} index={i} />
                ))}
              </div>
            </section>
          )}

          <div className="related-links">
            <Link to="/chu-de" className="chip">{t("Chủ đề năm")}</Link>
            <Link to="/video" className="chip">{t("Video thờ phượng")}</Link>
          </div>
        </article>
      )}
    </main>
  );
}

export default function Sermons() {
  const { sermonId } = useParams();
  return sermonId ? <SermonDetail id={sermonId} /> : <SermonList />;
}
