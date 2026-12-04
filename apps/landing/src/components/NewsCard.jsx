import { Link } from "react-router-dom";
import { PiArrowRight, PiCalendarBlank } from "react-icons/pi";
import { driveImage } from "../lib/gallery.js";
import { formatNewsDate, postKey, postPath, prefetchPost } from "../lib/news.js";

import { t } from "../lib/i18n.js";
/** Ảnh bìa bài viết: ảnh Drive, gradient demo, hoặc nền trống khi bài chưa có bìa. */
export function NewsCover({ post, width }) {
  if (post.demo) return <div className="media-tile media-demo" style={{ "--h": post.hue ?? 24 }} />;
  if (!post.cover) return <div className="media-tile news-nocover" />;
  return (
    <img
      className="media-tile"
      src={driveImage(post.cover, width)}
      alt={post.title}
      loading="lazy"
      decoding="async"
    />
  );
}

/** Thẻ bài viết kính trong lưới Tin tức. */
export default function NewsCard({ post, index = 0 }) {
  return (
    <Link
      to={postPath(post)}
      className="news-card glass sfx-rise"
      style={{ "--i": index % 4 }}
      onMouseEnter={() => prefetchPost(postKey(post))}
      onFocus={() => prefetchPost(postKey(post))}
    >
      <div className="news-media">
        <NewsCover post={post} width={800} />
      </div>
      <div className="news-body">
        <time className="news-date" dateTime={post.date}>
          <PiCalendarBlank aria-hidden="true" />
          {formatNewsDate(post.date)}
        </time>
        <h3 className="news-title">{post.title}</h3>
        {post.description && <p className="news-desc">{post.description}</p>}
        {/* Thẻ ở đây chỉ là chữ (cả thẻ đã là liên kết); bấm được ở trang bài viết. */}
        {post.tags?.length > 0 && <p className="news-tags">{post.tags.slice(0, 3).map((tag) => <span key={tag}>#{tag}</span>)}</p>}
        <span className="news-more">
          {t("Đọc bài viết")}
          <PiArrowRight aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
