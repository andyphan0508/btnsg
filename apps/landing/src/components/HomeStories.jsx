import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiCalendarBlank, PiQuotesFill } from "react-icons/pi";
import { stripHtmlToText } from "@btnsg/shared";
import { driveImage } from "../lib/gallery.js";
import { CATEGORIES, fetchPosts, formatNewsDate, postKey, postPath, prefetchPost, readNewsCache } from "../lib/news.js";

import { t } from "../lib/i18n.js";
const excerptOf = (post) => {
  const plain = stripHtmlToText(post.description || post.summary || post.content || "");
  if (!plain) return t("Đọc bài chia sẻ chi tiết từ Ban Thanh Niên HTTL Sài Gòn.");
  if (plain.length <= 155) return plain;
  return `${plain.slice(0, 152).trim()}…`;
};

export default function HomeStories() {
  const [posts, setPosts] = useState(() => readNewsCache("list:all") || []);
  const [loading, setLoading] = useState(() => !readNewsCache("list:all"));

  useEffect(() => {
    let alive = true;
    fetchPosts("")
      .then((list) => {
        if (!alive) return;
        setPosts(Array.isArray(list) ? list : []);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const items = posts.slice(0, 3);
  if (!loading && items.length === 0) return null;

  return (
    <section className="section wrap editorial-section" aria-labelledby="home-stories-title">
      <div className="section-split-head">
        <div>
          <h2 id="home-stories-title">{t("Câu chuyện đức tin giữa đời thường")}</h2>
          <p className="sub">
            {t("Những bài viết suy ngẫm Lời Chúa, lời chứng bước đi cùng Ngài và tin tức sinh hoạt mới nhất từ các bạn trẻ.")}
          </p>
        </div>
        <Link className="btn ghost" to="/tin-tuc">
          {t("Xem tất cả bài viết")} <PiArrowRight size={16} />
        </Link>
      </div>

      {loading ? (
        <div className="stories-editorial-grid is-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="story-card-skeleton skel-box" />
          ))}
        </div>
      ) : (
        // Bài đầu lớn, các bài sau gọn bên cạnh (1–3 bài đều khớp lưới).
        <div className={`stories-editorial-grid is-${items.length}`}>
          {items.map((post, idx) => {
            const coverId = !post.demo ? post.cover || post.images?.[0]?.id : "";
            const dateLabel = formatNewsDate(post.date);
            const lead = idx === 0;
            return (
              <article key={post.id} className={`story-card${lead ? " is-lead" : ""}`}>
                <Link
                  to={postPath(post)}
                  className={`story-card-media${coverId ? "" : " is-text"}`}
                  onMouseEnter={() => prefetchPost(postKey(post))}
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  {coverId ? (
                    <img src={driveImage(coverId, lead ? 1100 : 520)} alt="" loading="lazy" decoding="async" />
                  ) : (
                    // Bài không ảnh bìa (VD tĩnh nguyện tự đăng hằng ngày): trích dẫn chữ thay ảnh.
                    <span className="story-quote">
                      <PiQuotesFill aria-hidden="true" />
                      {lead && <span className="story-quote-text">{excerptOf(post)}</span>}
                    </span>
                  )}
                </Link>
                <div className="story-card-body">
                  <div className="story-card-meta">
                    <span className="story-chip">{t(CATEGORIES[post.category].label)}</span>
                    {dateLabel && (
                      <>
                        <PiCalendarBlank size={14} />
                        <span>{dateLabel}</span>
                      </>
                    )}
                  </div>
                  <h3 className="story-card-title">
                    <Link to={postPath(post)} onMouseEnter={() => prefetchPost(postKey(post))}>
                      {post.title}
                    </Link>
                  </h3>
                  <p className="story-card-excerpt">{excerptOf(post)}</p>
                  <Link
                    className="story-card-more"
                    to={postPath(post)}
                    onMouseEnter={() => prefetchPost(postKey(post))}
                  >
                    {t("Đọc tiếp")} <PiArrowRight size={15} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
