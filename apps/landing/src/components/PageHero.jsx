import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { toSiteImageUrl } from "@btnsg/shared";
import { loadImages, pickImage } from "../lib/gallery.js";
import { content, heroImage } from "../lib/siteContent.js";
import MediaTile from "./MediaTile.jsx";

/**
 * Đầu trang con hỗ trợ thay ảnh riêng + chọn 5 preset giao diện Hero:
 * - split (2 cột chuẩn), cover (ảnh bìa toàn khung), centered (tạp chí căn giữa),
 *   warm (nền nâu ấm nổi bật), minimal (tối giản không ảnh).
 */
export default function PageHero({ eyebrow, title, lead, image, theme = "split", seed, offset = 0 }) {
  const { pathname } = useLocation();
  const key = seed || pathname;
  const customUrl = toSiteImageUrl(image, 1600);
  const preset = theme || "split";

  const [galleryImage, setGalleryImage] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const siteTitle = content.general.seoTitle;
    document.title = title ? `${title} — ${siteTitle}` : siteTitle;
    return () => {
      document.title = siteTitle;
    };
  }, [title, content.general.seoTitle]);

  useEffect(() => {
    if (customUrl || preset === "minimal") {
      setGalleryImage(null);
      setLoaded(true);
      return undefined;
    }
    let alive = true;
    loadImages()
      .then((images) => alive && setGalleryImage(pickImage(images, key, offset)))
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, [key, offset, customUrl, preset]);

  const fallbackPhoto = loaded && !galleryImage ? { id: "hero-fallback", src: heroImage(), thumb: heroImage(), name: title } : null;
  const displayImage = customUrl
    ? { id: "custom-hero", src: customUrl, thumb: customUrl, name: title }
    : galleryImage || fallbackPhoto;

  return (
    <header className={`page-hero page-hero-clean page-hero--${preset}`}>
      {preset === "cover" && displayImage && (
        <div className="page-hero-bg" aria-hidden="true">
          <MediaTile image={displayImage} width={1600} sizes="100vw" eager />
          <span className="page-hero-scrim" />
        </div>
      )}

      <div className="wrap page-hero-grid">
        <div className="hero-copy">
          {eyebrow && (
            <span className="eyebrow" style={{ marginBottom: "0.75rem" }}>
              {eyebrow}
            </span>
          )}
          <h1 className="page-hero-title">{title}</h1>
          {lead && <p className="hero-lead hero-lead-clean">{lead}</p>}
        </div>

        {preset !== "cover" && preset !== "minimal" && (
          <div className="hero-visual" aria-hidden="true">
            <figure className="page-hero-photo">
              {displayImage ? <MediaTile image={displayImage} width={1200} sizes="(max-width: 900px) 92vw, 45vw" eager /> : <span className="frame-empty" />}
            </figure>
          </div>
        )}
      </div>
    </header>
  );
}
