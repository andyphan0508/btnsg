import { Link } from "react-router-dom";
import { PiArrowRight, PiCalendarBlank } from "react-icons/pi";
import { formatNewsDate, postKey, postPath, prefetchPost } from "../lib/news.js";
import { NewsCover } from "./NewsCard.jsx";

import { t } from "../lib/i18n.js";
/** Bài viết mới nhất: thẻ kính lớn chia đôi ảnh / chữ. */
export default function NewsFeaturedCard({ post }) {
  return (
    <Link
      to={postPath(post)}
      className="news-featured glass sfx-rise"
      onMouseEnter={() => prefetchPost(postKey(post))}
      onFocus={() => prefetchPost(postKey(post))}
    >
      <div className="news-media">
        <NewsCover post={post} width={1200} />
      </div>
      <div className="news-body">
        <div className="news-meta">
          <span className="live-chip">{t("Mới nhất")}</span>
          <time className="news-date" dateTime={post.date}>
            <PiCalendarBlank aria-hidden="true" />
            {formatNewsDate(post.date)}
          </time>
        </div>
        <h2 className="news-title">{post.title}</h2>
        {post.description && <p className="news-desc">{post.description}</p>}
        <span className="btn btn-sun news-cta">
          {t("Đọc toàn bộ bài viết")}
          <span className="btn-icon">
            <PiArrowRight />
          </span>
        </span>
      </div>
    </Link>
  );
}
