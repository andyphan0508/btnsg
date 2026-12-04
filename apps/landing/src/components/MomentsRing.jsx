import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowRight, PiImages } from "react-icons/pi";
import MediaTile from "./MediaTile.jsx";
import EmptyState from "./EmptyState.jsx";
import Lightbox from "./Lightbox.jsx";
import { loadImages, pickImages } from "../lib/gallery.js";
import { content } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";

import { t } from "../lib/i18n.js";
const COUNT = 9;
// Lưới 4 cột, ảnh đầu chiếm 2x2: 5 hoặc 9 ảnh lấp kín khung, số khác để lại ô trống.
const fit = (list) => list.slice(0, list.length >= 9 ? 9 : list.length >= 5 ? 5 : list.length);

/**
 * Thư viện ảnh đời thường: bố cục mosaic biên tập, bấm vào từng ảnh để phóng to xem ngay kèm chia sẻ.
 */
export default function MomentsRing() {
  const [images, setImages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((all) => {
        if (alive) setImages(fit(pickImages(all, "home-mosaic", COUNT)));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const isEmpty = loaded && images.length === 0;
  const navigate = (nextIndex) => {
    if (images.length === 0) return;
    setLightboxIndex(((nextIndex % images.length) + images.length) % images.length);
  };

  return (
    <section className="section editorial-section">
      <div className="wrap">
        <div className="section-split-head">
          <div>
            <h2>
              <Rich text={content.home.ringTitle} />
            </h2>
            <p className="sub">{content.home.ringCaption}</p>
          </div>
          <Link className="btn ghost" to="/thu-vien">
            <PiImages size={17} /> {t("Xem toàn bộ thư viện")} <PiArrowRight size={16} />
          </Link>
        </div>

        {isEmpty ? (
          <EmptyState
            icon="gallery"
            compact
            eyebrow={t("Thư viện ảnh")}
            title={t("Khoảnh khắc sắp được chia sẻ")}
            description={t("Những hình ảnh thờ phượng, sinh hoạt và phục vụ của Ban Thanh Niên sẽ sớm được cập nhật tại đây.")}
            action={{ label: t("Mở thư viện ảnh"), to: "/thu-vien", icon: "arrow" }}
          />
        ) : !loaded ? (
          <div className="moments-mosaic-grid">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`mosaic-tile skel-box${i === 0 ? " is-lead" : ""}`} />
            ))}
          </div>
        ) : (
          <div className="moments-mosaic-grid">
            {images.map((img, i) => {
              const title = (img.name || "").replace(/\.[^/.]+$/, "");
              const prog = img.program || (Array.isArray(img.tags) && img.tags[0]) || "";
              return (
                <button
                  key={img.id || i}
                  type="button"
                  className={`mosaic-tile${i === 0 ? " is-lead" : ""}`}
                  onClick={() => setLightboxIndex(i)}
                  aria-label={t("Phóng to ảnh {name}", { name: title || i + 1 })}
                >
                  <MediaTile image={img} width={i === 0 ? 1200 : 720} sizes="(max-width: 900px) 92vw, 50vw" />
                  {(prog || title) && (
                    <span className="mosaic-tile-cap">
                      {prog && <span className="mosaic-tile-prog">{prog}</span>}
                      {title && <span className="mosaic-tile-name">{title}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <Lightbox
        images={images}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={navigate}
      />
    </section>
  );
}
