import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PiArrowRight, PiTag } from "react-icons/pi";
import { normalizeTag, sameTag } from "@btnsg/shared";
import PageHero from "../components/PageHero.jsx";
import NewsCard from "../components/NewsCard.jsx";
import Pagination, { usePaged } from "../components/Pagination.jsx";
import Lightbox from "../components/Lightbox.jsx";
import MediaTile from "../components/MediaTile.jsx";
import { NewsSkeleton } from "../components/Skeleton.jsx";
import { SermonCard, loadSermonList } from "./Sermons.jsx";
import { fetchPosts, readNewsCache } from "../lib/news.js";
import { loadImages, withTag } from "../lib/gallery.js";

import { t } from "../lib/i18n.js";
const PHOTO_PREVIEW = 12;
const hasTag = (item, tag) => (item.tags || []).some((x) => sameTag(x, tag));

/** Trang /the/:tag — gom bài viết, bài giảng và ảnh cùng thẻ, kèm đám mây "Tất cả thẻ". */
export default function Tag() {
  const { tag } = useParams(); // react-router đã giải mã %xx
  return <TagView key={tag} tag={normalizeTag(tag)} />;
}

function TagView({ tag }) {
  const [posts, setPosts] = useState(() => readNewsCache("list:all") || []);
  const [sermons, setSermons] = useState([]);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    let alive = true;
    // Mỗi nguồn lỗi riêng thì bỏ qua nguồn đó, các phần còn lại vẫn hiện.
    Promise.all([
      fetchPosts("").then((v) => alive && setPosts(v), () => {}),
      loadSermonList().then((v) => alive && setSermons(Array.isArray(v?.sermons) ? v.sermons : []), () => {}),
      loadImages().then((v) => alive && setImages(v || []), () => {}),
    ]).then(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const matchedPosts = useMemo(() => posts.filter((p) => hasTag(p, tag)), [posts, tag]);
  const matchedSermons = useMemo(() => sermons.filter((s) => hasTag(s, tag)), [sermons, tag]);
  const matchedImages = useMemo(() => withTag(images, tag), [images, tag]);
  const postPages = usePaged(matchedPosts, { param: "trang" });
  const sermonPages = usePaged(matchedSermons, { param: "trang-bg" });

  // Đám mây thẻ: gộp theo NFC + không phân biệt hoa thường, đếm số mục.
  const cloud = useMemo(() => {
    const counts = new Map();
    for (const item of [...posts, ...sermons, ...images])
      for (const raw of new Set((item.tags || []).map(normalizeTag).filter(Boolean))) {
        const key = raw.toLocaleLowerCase("vi");
        counts.set(key, { name: counts.get(key)?.name || raw, n: (counts.get(key)?.n || 0) + 1 });
      }
    return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "vi"));
  }, [posts, sermons, images]);

  const empty = (text) => <p className="cell-muted">{text}</p>;

  return (
    <>
      <PageHero title={t("Thẻ: {tag}", { tag })} lead={t("Bài viết, bài giảng và hình ảnh cùng thẻ này.")} theme="minimal" />
      <main className="section section-tight">
        <div className="wrap tag-page">
          {loading && matchedPosts.length === 0 ? (
            <NewsSkeleton />
          ) : (
            <>
              <section aria-labelledby="tag-posts">
                <h2 id="tag-posts">{t("Bài viết")}</h2>
                {matchedPosts.length ? (
                  <>
                    <div className="news-grid news-grid-4">
                      {postPages.pageItems.map((post, i) => (
                        <NewsCard key={post.id} post={post} index={i} />
                      ))}
                    </div>
                    <Pagination page={postPages.page} total={postPages.total} onChange={postPages.setPage} scrollTo="tag-posts" />
                  </>
                ) : (
                  empty(t("Chưa có bài viết nào gắn thẻ này."))
                )}
              </section>

              <section aria-labelledby="tag-sermons">
                <h2 id="tag-sermons">{t("Bài giảng")}</h2>
                {matchedSermons.length ? (
                  <>
                    <div className="news-grid news-grid-4">
                      {sermonPages.pageItems.map((s, i) => (
                        <SermonCard key={s.id} sermon={s} index={i} />
                      ))}
                    </div>
                    <Pagination page={sermonPages.page} total={sermonPages.total} onChange={sermonPages.setPage} scrollTo="tag-sermons" />
                  </>
                ) : (
                  empty(t("Chưa có bài giảng nào gắn thẻ này."))
                )}
              </section>

              <section aria-labelledby="tag-photos">
                <h2 id="tag-photos">{t("Hình ảnh")}</h2>
                {matchedImages.length ? (
                  <>
                    <div className="tag-photos">
                      {matchedImages.slice(0, PHOTO_PREVIEW).map((image, i) => (
                        <button key={image.id} type="button" onClick={() => setLightboxIndex(i)} aria-label={image.name || t("Xem ảnh")}>
                          <MediaTile image={image} width={400} />
                        </button>
                      ))}
                    </div>
                    {matchedImages.length > PHOTO_PREVIEW && (
                      <Link className="btn ghost" to={`/thu-vien?tag=${encodeURIComponent(tag)}`}>
                        {t("Xem tất cả {count} ảnh", { count: matchedImages.length })} <PiArrowRight size={16} />
                      </Link>
                    )}
                  </>
                ) : (
                  empty(t("Chưa có hình ảnh nào gắn thẻ này."))
                )}
              </section>
            </>
          )}

          {cloud.length > 0 && (
            <section aria-labelledby="tag-cloud">
              <h2 id="tag-cloud">{t("Tất cả thẻ")}</h2>
              <div className="chip-row">
                {cloud.map(({ name, n }) => (
                  <Link key={name} className={`chip${sameTag(name, tag) ? " is-active" : ""}`} to={`/the/${encodeURIComponent(name)}`}>
                    <PiTag aria-hidden="true" />
                    {name} <small>{n}</small>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <Lightbox images={matchedImages} index={lightboxIndex} onClose={() => setLightboxIndex(null)} onNavigate={(i) => setLightboxIndex((i + matchedImages.length) % matchedImages.length)} />
    </>
  );
}
