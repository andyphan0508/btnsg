import { useEffect } from "react";
import { Link } from "react-router-dom";
import { PiArrowSquareOut, PiCalendarBlank, PiCaretLeft, PiCaretRight, PiTag, PiX } from "react-icons/pi";
import { m, AnimatePresence } from "motion/react";
import MediaTile from "./MediaTile.jsx";
import ShareBar from "./ShareBar.jsx";
import { imageUrl } from "../lib/gallery.js";
import { useScrollLock } from "../lib/scroll.js";

import { t } from "../lib/i18n.js";
/** Lightbox: xem ảnh phóng to kèm thông tin chương trình, tags và thanh chia sẻ đa nền tảng. */
export default function Lightbox({ images = [], index, onClose, onNavigate }) {
  const isOpen = index !== null && index >= 0 && Boolean(images[index]);
  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onNavigate(index - 1);
      else if (e.key === "ArrowRight") onNavigate(index + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, index, onClose, onNavigate]);

  const image = images[index];
  const hasFile = Boolean(image) && !image.demo;
  const cleanTitle =
    (image?.name || "")
      .replace(/^(Copy of |Sao chép của )/i, "")
      .replace(/\.[^/.]+$/, "") || t("Khoảnh khắc #{n}", { n: (index ?? 0) + 1 });
  const origin = typeof window !== "undefined" ? window.location.origin : "https://btnsg-landing.pages.dev";
  const shareTarget = hasFile ? imageUrl(image, 1600) : `${origin}/thu-vien`;

  const go = (step) => (e) => {
    e.stopPropagation();
    onNavigate(index + step);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          className="lightbox"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={cleanTitle}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-info">
              <span className="lightbox-count">
                {index + 1} / {images.length}
              </span>
              <h3>{cleanTitle}</h3>
              <div className="lightbox-meta-row">
                {image?.program && (
                  <span className="lightbox-meta-pill">{image.program}</span>
                )}
                {image?.date && (
                  <span className="lightbox-meta-pill">
                    <PiCalendarBlank size={13} /> {image.date}
                  </span>
                )}
                {Array.isArray(image?.tags) &&
                  image.tags.slice(0, 3).map((tag) => (
                    <Link key={tag} to={`/the/${encodeURIComponent(tag)}`} className="lightbox-meta-pill" onClick={onClose}>
                      <PiTag size={13} /> {tag}
                    </Link>
                  ))}
              </div>
            </div>
            <div className="lightbox-actions">
              {hasFile && (
                <a
                  className="chip"
                  href={imageUrl(image, 1920)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t("Mở ảnh gốc trong tab mới")}
                >
                  <PiArrowSquareOut aria-hidden="true" />
                  <span>{t("Ảnh gốc")}</span>
                </a>
              )}
              <button className="icon-btn" onClick={onClose} aria-label={t("Đóng")} type="button">
                <PiX />
              </button>
            </div>
          </div>

          <m.div
            className="lightbox-stage"
            onClick={(e) => e.stopPropagation()}
            key={image?.id || index}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <MediaTile image={image} width={1920} eager fit="contain" />
          </m.div>

          <div className="lightbox-share-foot" onClick={(e) => e.stopPropagation()}>
            <ShareBar
              compact
              url={shareTarget}
              title={cleanTitle}
              description={image?.program ? t("{program} — Ban Thanh Niên HTTL Sài Gòn", { program: image.program }) : t("Khoảnh khắc Ban Thanh Niên HTTL Sài Gòn")}
            />
          </div>

          <button className="lightbox-nav is-prev" onClick={go(-1)} aria-label={t("Ảnh trước")} type="button">
            <PiCaretLeft />
          </button>
          <button className="lightbox-nav is-next" onClick={go(1)} aria-label={t("Ảnh kế tiếp")} type="button">
            <PiCaretRight />
          </button>
        </m.div>
      )}
    </AnimatePresence>
  );
}
