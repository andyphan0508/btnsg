import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { PiArrowLeft, PiBookOpenText, PiCalendarBlank, PiClock } from "react-icons/pi";
import { stripHtmlToText } from "@btnsg/shared";
import Markdown from "../components/Markdown.jsx";
import ShareBar from "../components/ShareBar.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { ArticleSkeleton } from "../components/Skeleton.jsx";
import { driveImage } from "../lib/gallery.js";
import NewsCard from "../components/NewsCard.jsx";
import TagChips from "../components/TagChips.jsx";
import { CATEGORIES, fetchPost, fetchPosts, formatNewsDate, postPath, readNewsCache, subscribeWindowFocus } from "../lib/news.js";

import { t, getLang } from "../lib/i18n.js";
const estimateReadMinutes = (content) => {
  const plain = stripHtmlToText(content || "");
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};

export default function NewsPost({ category = "tin-tuc" }) {
  const { path: basePath, label } = CATEGORIES[category];
  const isDevotions = category === "tinh-nguyen";
  const allLabel = isDevotions ? t("Tất cả bài tĩnh nguyện") : t("Tất cả tin tức");
  const { postId } = useParams();
  const [post, setPost] = useState(() => readNewsCache(`post:${postId}`));
  const [isLoadingPost, setIsLoadingPost] = useState(!post);
  const [postError, setPostError] = useState(null);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const loadPost = async (silent) => {
    try {
      const data = await fetchPost(postId, silent);
      setPost(data);
      setPostError(null);
    } catch (error) {
      if (!silent) setPostError(error.message || t("Không tải được bài viết."));
    } finally {
      setIsLoadingPost(false);
    }
  };

  useEffect(() => {
    const cachedPost = readNewsCache(`post:${postId}`);
    setPost(cachedPost);
    setIsLoadingPost(!cachedPost);
    setPostError(null);
    loadPost(Boolean(cachedPost));
    return subscribeWindowFocus(() => loadPost(true));
  }, [postId]);

  const [others, setOthers] = useState(() => readNewsCache(`list:${category}`) || []);
  useEffect(() => {
    let alive = true;
    fetchPosts(category)
      .then((list) => alive && setOthers(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [category]);

  useEffect(() => {
    if (!post?.title) return undefined;
    const previous = document.title;
    document.title = `${post.title} — ${t(label)}`;
    return () => {
      document.title = previous;
    };
  }, [post?.title, getLang()]);

  // Danh sách đã sắp mới → cũ: bài "trước" là bài cũ hơn, "sau" là bài mới hơn.
  const idx = others.findIndex((p) => p.id === postId);
  const newerPost = idx > 0 ? others[idx - 1] : null;
  const olderPost = idx >= 0 ? others[idx + 1] : null;
  const moreOthers = others.filter((p) => p.id !== postId).slice(0, 3);

  const imageMap = {};
  for (const image of post?.images || []) {
    const name = image.name.normalize("NFC").toLowerCase();
    imageMap[name] = image.id;
    imageMap[name.replace(/\.[a-z0-9]+$/i, "")] = image.id;
  }

  const onRetry = () => {
    setIsLoadingPost(true);
    setPostError(null);
    loadPost(false);
  };

  return (
    <main className="wrap article-page">
      {isLoadingPost && <ArticleSkeleton />}
      {!isLoadingPost && postError && (
        <EmptyState
          icon="error"
          variant="error"
          eyebrow={t(label)}
          title={t("Chưa thể mở bài viết này")}
          description={
            postError === t("Không tìm thấy bài viết.") ? t("Bài viết có thể đã được gỡ hoặc đường dẫn bị sai.") : postError
          }
          action={{ label: allLabel, to: basePath, icon: "back" }}
          secondaryAction={{ label: t("Thử lại"), onClick: onRetry, icon: "retry" }}
        />
      )}
      {!isLoadingPost && !postError && !post && (
        <EmptyState
          icon="news"
          eyebrow={t(label)}
          title={t("Không tìm thấy bài viết")}
          description={t("Bài viết có thể đã được gỡ hoặc đường dẫn bị sai.")}
          action={{ label: allLabel, to: basePath, icon: "back" }}
        />
      )}

      {/* Bài thuộc chuyên mục khác (mở nhầm đường dẫn) → chuyển sang đúng đường dẫn. */}
      {!isLoadingPost && !postError && post && (post.category || "tin-tuc") !== category && <Navigate to={postPath(post)} replace />}

      {!isLoadingPost && !postError && post && (post.category || "tin-tuc") === category && (
        <article className="article">
          <Link to={basePath} className="chip">
            <PiArrowLeft aria-hidden="true" />
            <span>{allLabel}</span>
          </Link>

          <header className="article-head">
            <div className="article-meta">
              <span className="chip">
                <PiCalendarBlank aria-hidden="true" />
                {formatNewsDate(post.date)}
              </span>
              <span className="chip">
                <PiClock aria-hidden="true" />
                {t("{n} phút đọc", { n: estimateReadMinutes(post.content) })}
              </span>
              {getLang() === "en" && <span className="lang-note">{t("Nội dung bằng tiếng Việt")}</span>}
            </div>
            {post.scripture && (
              <p className="article-scripture">
                <PiBookOpenText aria-hidden="true" />
                {post.scripture}
              </p>
            )}
            <h1 className="article-title">{post.title}</h1>
            {post.description && <p className="article-desc">{post.description}</p>}
          </header>

          {post.cover && !post.demo && (
            <img className="article-cover" src={driveImage(post.cover, 1600)} alt="" decoding="async" />
          )}

          <Markdown content={post.content} imageMap={imageMap} coverId={post.cover} />

          <TagChips tags={post.tags} />

          <footer className="article-foot">
            <Link to={basePath} className="btn btn-glass">
              <PiArrowLeft aria-hidden="true" />
              <span>{t("Xem các bài viết khác")}</span>
            </Link>
            <ShareBar
              url={shareUrl}
              title={post.title}
              description={post.description || stripHtmlToText(post.content || "").slice(0, 160)}
              label={t("Chia sẻ bài viết")}
            />
          </footer>

          {(newerPost || olderPost) && (
            <nav className="article-pager" aria-label={t("Bài trước và bài sau")}>
              {olderPost ? <Link to={postPath(olderPost)}>{t("← Bài trước")}</Link> : <span />}
              {newerPost && <Link to={postPath(newerPost)}>{t("Bài sau →")}</Link>}
            </nav>
          )}

          {moreOthers.length > 0 && (
            <section aria-labelledby="more-posts">
              <h2 id="more-posts">{t("Bài viết khác")}</h2>
              <div className="news-grid">
                {moreOthers.map((p, i) => (
                  <NewsCard key={p.id} post={p} index={i} />
                ))}
              </div>
            </section>
          )}
        </article>
      )}
    </main>
  );
}
