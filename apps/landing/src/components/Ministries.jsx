import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PiArrowRight } from "react-icons/pi";
import MediaTile from "./MediaTile.jsx";
import { normLink, extProps } from "../lib/links.js";
import EmptyState from "./EmptyState.jsx";
import { iconFor } from "../lib/icons.js";
import { content } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import { cardImages, loadImages } from "../lib/gallery.js";

import { t } from "../lib/i18n.js";
const FALLBACK_HUES = [22, 34, 210, 14, 150, 268];

/**
 * Các mảng mục vụ: lưới thẻ ảnh 3 cột rõ ràng, nhấn vào điều hướng tới trang đích tương ứng.
 */
export default function Ministries() {
  const { pathname } = useLocation();
  const [library, setLibrary] = useState([]);
  const { home, ministries } = content;
  const images = cardImages(ministries, library, { seed: "muc-vu-luoi", fallback: true });

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((all) => alive && setLibrary(all))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="section editorial-section">
      <div className="wrap">
        <div className="section-split-head">
          <div>
            <h2>
              <Rich text={home.ministriesTitle} />
            </h2>
            <p className="sub">{home.ministriesLead}</p>
          </div>
          {pathname !== "/muc-vu" && (
            <Link className="btn ghost" to="/muc-vu">
              {t("Tìm hiểu các ban ngành")} <PiArrowRight size={16} />
            </Link>
          )}
        </div>

        {ministries.length === 0 ? (
          <EmptyState
            icon="default"
            compact
            title={t("Chưa có thông tin mục vụ")}
            description={t("Danh sách các mảng mục vụ của Ban Thanh Niên sẽ sớm được cập nhật tại đây.")}
          />
        ) : (
          <div className="ministries-editorial-grid">
            {ministries.map((m, i) => {
              const Icon = iconFor(m.icon);
              const { external: isExternal, href: target } = normLink(m.link || "/muc-vu");
              const isSelfPage = !isExternal && pathname === target;

              const inner = (
                <>
                  <div className="ministry-photo-media">
                    {images[i] ? (
                      <MediaTile image={images[i]} width={900} sizes="(max-width: 900px) 92vw, 33vw" />
                    ) : (
                      <div
                        className="media-tile media-demo"
                        style={{ "--h": FALLBACK_HUES[i % FALLBACK_HUES.length] }}
                      />
                    )}
                    <span className="ministry-photo-badge">{m.kind}</span>
                  </div>
                  <div className="ministry-photo-body">
                    <div className="ministry-photo-head">
                      <span className="ministry-photo-icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <h3>{m.title}</h3>
                    </div>
                    <p>{m.desc}</p>
                  </div>
                </>
              );

              if (isSelfPage) {
                return (
                  <article key={i} className="ministry-photo-card">
                    {inner}
                  </article>
                );
              }

              if (isExternal) {
                return (
                  <a
                    key={i}
                    href={target}
                    {...extProps(target)}
                    className="ministry-photo-card is-link"
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <Link key={i} to={target} className="ministry-photo-card is-link">
                  {inner}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
