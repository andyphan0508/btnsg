import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiChatCircleText, PiHandsPraying, PiQuotes } from "react-icons/pi";
import { sameTag } from "@btnsg/shared";
import NewsCard from "./NewsCard.jsx";
import Lightbox from "./Lightbox.jsx";
import MediaTile from "./MediaTile.jsx";
import { NewsSkeleton } from "./Skeleton.jsx";
import { openContactPanel } from "../lib/contact.js";
import { withTag } from "../lib/gallery.js";
import { fetchPosts, readNewsCache } from "../lib/news.js";
import { t } from "../lib/i18n.js";

const POSTS_MAX = 8; // lưới 4×2, còn lại xem ở trang thẻ
const PHOTOS_MAX = 12;
const lines = (list) => (Array.isArray(list) ? list.map((x) => String(x || "").trim()).filter(Boolean) : []);

/** Nan đề cầu nguyện: câu trích chung + hai cột (Ban / các bạn), chỉ hiện phần có nội dung. */
export function PrayerSection({ item }) {
  const quote = String(item.prayerQuote || "").trim();
  const ref = String(item.prayerQuoteRef || "").trim();
  const columns = [
    ["Ban Thanh Niên", lines(item.prayerTeam)],
    ["Các bạn", lines(item.prayerMembers)],
  ].filter(([, list]) => list.length);
  if (!quote && !columns.length) return null;
  return (
    <section className="activity-block glass sfx-rise" aria-labelledby="activity-prayer">
      <h2 id="activity-prayer" className="activity-body-title">
        <PiHandsPraying aria-hidden="true" size={22} /> {t("Nan đề cầu nguyện")}
      </h2>
      {quote && (
        <blockquote className="activity-quote">
          <PiQuotes aria-hidden="true" className="activity-quote-mark" />
          <p>{quote}</p>
          {ref && <footer>— {ref}</footer>}
        </blockquote>
      )}
      {columns.length > 0 && (
        <div className="activity-prayer-cols">
          {columns.map(([name, list]) => (
            <div key={name} className="activity-prayer-col">
              <h3>{t(name)}</h3>
              <ul>
                {list.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <div className="activity-prayer-foot">
        <span>{t("Cùng cầu nguyện với chúng mình")}</span>
        <button type="button" className="btn ghost" onClick={openContactPanel}>
          <PiChatCircleText aria-hidden="true" /> {t("Gửi nan đề cho Ban")}
        </button>
      </div>
    </section>
  );
}

/** Bài Tin tức + Tĩnh nguyện mang tag của hoạt động (mới nhất trước); không có bài → ẩn cả mục. */
export function PostsSection({ tag }) {
  const [posts, setPosts] = useState(() => readNewsCache("list:all") || []);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    fetchPosts("")
      .then((v) => alive && setPosts(v), () => {})
      .then(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);
  const matched = useMemo(() => posts.filter((p) => (p.tags || []).some((x) => sameTag(x, tag))), [posts, tag]);
  if (!tag) return null;
  if (loading && !matched.length)
    return (
      <section className="section section-tight">
        <div className="wrap activity-wrap">
          <NewsSkeleton />
        </div>
      </section>
    );
  if (!matched.length) return null;
  return (
    <section className="section section-tight" aria-labelledby="activity-posts">
      <div className="wrap activity-wrap">
        <div className="section-split-head">
          <h2 id="activity-posts">{t("Bài đăng")}</h2>
          <Link className="btn ghost" to={`/the/${encodeURIComponent(tag)}`}>
            {t("Xem tất cả bài có tag")} <PiArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="news-grid news-grid-4">
          {matched.slice(0, POSTS_MAX).map((post, i) => (
            <NewsCard key={post.id} post={post} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** Mỗi tag một album ảnh Khoảnh khắc (dùng chung thư viện ảnh đã tải); album trống thì ẩn. */
export function AlbumSections({ tags, library }) {
  const [open, setOpen] = useState(null); // { images, index }
  const albums = lines(tags)
    .map((tag) => ({ tag, images: withTag(library, tag) }))
    .filter((a) => a.images.length);
  if (!albums.length) return null;
  return (
    <>
      {albums.map(({ tag, images }) => (
        <section key={tag} className="section section-tight activity-album" aria-label={tag}>
          <div className="wrap activity-wrap">
            <div className="section-split-head">
              <h2>{tag}</h2>
              <Link className="btn ghost" to={`/thu-vien?tag=${encodeURIComponent(tag)}`}>
                {t("Xem thêm trong Thư viện ảnh")} <PiArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="tag-photos">
              {images.slice(0, PHOTOS_MAX).map((image, i) => (
                <button key={image.id} type="button" onClick={() => setOpen({ images, index: i })} aria-label={image.name || t("Xem ảnh")}>
                  <MediaTile image={image} width={400} />
                </button>
              ))}
            </div>
          </div>
        </section>
      ))}
      <Lightbox
        images={open?.images || []}
        index={open ? open.index : null}
        onClose={() => setOpen(null)}
        onNavigate={(i) => setOpen((o) => ({ ...o, index: (i + o.images.length) % o.images.length }))}
      />
    </>
  );
}
