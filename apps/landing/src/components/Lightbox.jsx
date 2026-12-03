import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowSquareOut, PiCalendarBlank, PiCaretLeft, PiCaretRight, PiTag, PiX } from "react-icons/pi";
import { m, AnimatePresence } from "motion/react";
import ShareBar from "./ShareBar.jsx";
import { imageUrl } from "../lib/gallery.js";
import { formatNewsDate } from "../lib/news.js";
import { useScrollLock } from "../lib/scroll.js";
import { t } from "../lib/i18n.js";

const FULL_WIDTH = 1920;
const SWIPE_PX = 50;

const titleOf = (image, index) =>
  (image?.name || "")
    .replace(/^(Copy of |Sao chép của )/i, "")
    .replace(/\.[^/.]+$/, "") || t("Khoảnh khắc #{n}", { n: (index ?? 0) + 1 });

/**
 * Ảnh trong lightbox: hiện ngay bản nhỏ (đã có trong cache từ lưới ảnh), bản nét đè lên khi tải xong.
 * Bo góc trên chính tấm ảnh nên không có khung tối thừa quanh ảnh dọc/ngang.
 */
function StageImage({ image, alt }) {
  const full = imageUrl(image, FULL_WIDTH);
  const thumb = imageUrl(image, 800);
  const [ready, setReady] = useState(false);
  // Khung ảnh tính theo tỉ lệ thật (CSS: vừa cả bề rộng lẫn chiều cao còn trống); ảnh Drive không có w/h → 3:2, ảnh "contain".
  const known = image.w > 0 && image.h > 0;
  const style = { "--ar": known ? image.w / image.h : 1.5 };

  if (image.demo) return <div className="lb-photo media-demo" style={{ "--h": image.hue ?? 24, "--ar": 4 / 3 }} role="img" aria-label={alt} />;

  return (
    <div className={`lb-photo${ready ? " is-ready" : ""}${known ? "" : " is-contain"}`} style={style}>
      {thumb !== full && <img className="lb-thumb" src={thumb} alt="" aria-hidden="true" decoding="async" />}
      <img
        className="lb-full"
        src={full}
        alt={alt}
        decoding="async"
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
        ref={(el) => el?.complete && el.naturalWidth && !ready && setReady(true)}
      />
      {!ready && <span className="lb-loading" aria-hidden="true" />}
    </div>
  );
}

/** Lightbox: xem ảnh lớn, vuốt / phím mũi tên để chuyển ảnh, vuốt xuống hoặc Esc để đóng, kèm thông tin và chia sẻ. */
export default function Lightbox({ images = [], index, onClose, onNavigate }) {
  const isOpen = index !== null && index >= 0 && Boolean(images[index]);
  const [dir, setDir] = useState(0);
  const closeRef = useRef(null);
  const touch = useRef(null);
  useScrollLock(isOpen);

  const goTo = (step) => {
    setDir(step);
    onNavigate(index + step);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") goTo(-1);
      else if (e.key === "ArrowRight") goTo(1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, index, onClose, onNavigate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đưa focus vào nút Đóng khi mở, trả focus về chỗ cũ khi đóng (bàn phím / trình đọc màn hình).
  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    return () => previous?.focus?.({ preventScroll: true });
  }, [isOpen]);

  // Tải sẵn ảnh trước / sau để bấm chuyển là hiện ngay.
  useEffect(() => {
    if (!isOpen || images.length < 2) return;
    for (const step of [1, -1]) {
      const near = images[(index + step + images.length) % images.length];
      if (near && !near.demo) new Image().src = imageUrl(near, FULL_WIDTH);
    }
  }, [isOpen, index, images]);

  const image = images[index];
  const hasFile = Boolean(image) && !image.demo;
  const title = titleOf(image, index);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://btnsg-landing.pages.dev";
  const shareTarget = hasFile ? imageUrl(image, 1600) : `${origin}/thu-vien`;
  const many = images.length > 1;

  const onTouchStart = (e) => {
    const p = e.touches[0];
    touch.current = e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
  };
  const onTouchEnd = (e) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - start.x;
    const dy = p.clientY - start.y;
    if (many && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.2) goTo(dx < 0 ? 1 : -1);
    else if (dy > SWIPE_PX * 2 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose();
  };

  const stop = (e) => e.stopPropagation();

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          className="lightbox"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="lightbox-bar" onClick={stop}>
            {many && (
              <span className="lightbox-count" aria-live="polite">
                {index + 1} / {images.length}
              </span>
            )}
            <div className="lightbox-info">
              <h3>{title}</h3>
              <div className="lightbox-meta-row">
                {image.program && <span className="lightbox-meta-pill">{image.program}</span>}
                {image.date && (
                  <time className="lightbox-meta-pill" dateTime={image.date}>
                    <PiCalendarBlank size={13} aria-hidden="true" /> {formatNewsDate(image.date)}
                  </time>
                )}
                {Array.isArray(image.tags) &&
                  image.tags.slice(0, 3).map((tag) => (
                    <Link key={tag} to={`/the/${encodeURIComponent(tag)}`} className="lightbox-meta-pill is-link" onClick={onClose}>
                      <PiTag size={13} aria-hidden="true" /> {tag}
                    </Link>
                  ))}
              </div>
            </div>
            <div className="lightbox-actions">
              {hasFile && (
                <a className="chip lightbox-original" href={imageUrl(image, FULL_WIDTH)} target="_blank" rel="noopener noreferrer" title={t("Mở ảnh gốc trong tab mới")}>
                  <PiArrowSquareOut aria-hidden="true" />
                  <span>{t("Ảnh gốc")}</span>
                </a>
              )}
              <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label={t("Đóng")} type="button">
                <PiX />
              </button>
            </div>
          </div>

          <div className="lightbox-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <AnimatePresence initial={false} custom={dir}>
              <m.div
                className="lightbox-slide"
                key={image.id || index}
                custom={dir}
                variants={{
                  enter: (d) => ({ opacity: 0, x: d * 48, scale: d ? 1 : 0.97 }),
                  center: { opacity: 1, x: 0, scale: 1 },
                  exit: (d) => ({ opacity: 0, x: d * -48 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              >
                <div onClick={stop}>
                  <StageImage image={image} alt={title} />
                </div>
              </m.div>
            </AnimatePresence>
          </div>

          <div className="lightbox-share-foot" onClick={stop}>
            <ShareBar
              compact
              url={shareTarget}
              title={title}
              description={image.program ? t("{program} — Ban Thanh Niên HTTL Sài Gòn", { program: image.program }) : t("Khoảnh khắc Ban Thanh Niên HTTL Sài Gòn")}
            />
          </div>

          {many && (
            <>
              <button className="lightbox-nav is-prev" onClick={(e) => (stop(e), goTo(-1))} aria-label={t("Ảnh trước")} type="button">
                <PiCaretLeft />
              </button>
              <button className="lightbox-nav is-next" onClick={(e) => (stop(e), goTo(1))} aria-label={t("Ảnh kế tiếp")} type="button">
                <PiCaretRight />
              </button>
            </>
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
}
