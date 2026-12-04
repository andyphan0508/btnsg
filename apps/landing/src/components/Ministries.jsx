import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PiArrowRight, PiArrowUpRight } from "react-icons/pi";
import MediaTile from "./MediaTile.jsx";
import { normLink, extProps } from "../lib/links.js";
import EmptyState from "./EmptyState.jsx";
import { content } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import { cardImages, loadImages } from "../lib/gallery.js";

import { t } from "../lib/i18n.js";
const FALLBACK_HUES = [22, 34, 210, 14, 150, 268];

/**
 * Các mảng mục vụ: danh sách chữ lớn kiểu biên tập. Máy tính: ảnh bên phải đổi theo dòng đang rê/focus.
 * Điện thoại (không có hover): mỗi dòng có ảnh nhỏ riêng.
 */
export default function Ministries() {
  const { pathname } = useLocation();
  const [library, setLibrary] = useState([]);
  const [active, setActive] = useState(0);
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
          <div className="ministry-index">
            <ol className="ministry-index-list">
              {ministries.map((m, i) => {
                const { external: isExternal, href: target } = normLink(m.link || "/muc-vu");
                const isSelfPage = !isExternal && pathname === target;
                const show = () => setActive(i);
                const rowProps = { className: `ministry-row${i === active ? " is-active" : ""}`, onMouseEnter: show, onFocus: show };

                const inner = (
                  <>
                    <span className="ministry-row-thumb" aria-hidden="true">
                      {images[i] ? (
                        <MediaTile image={images[i]} width={320} sizes="96px" />
                      ) : (
                        <span className="media-tile media-demo" style={{ "--h": FALLBACK_HUES[i % FALLBACK_HUES.length] }} />
                      )}
                    </span>
                    <span className="ministry-row-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <span className="ministry-row-text">
                      <span className="ministry-row-title">{m.title}</span>
                      {m.kind && <span className="ministry-row-kind">{m.kind}</span>}
                      {m.desc && <span className="ministry-row-desc">{m.desc}</span>}
                    </span>
                    {!isSelfPage && <PiArrowUpRight className="ministry-row-go" aria-hidden="true" />}
                  </>
                );

                return (
                  <li key={i}>
                    {isSelfPage ? (
                      <div {...rowProps} tabIndex={0}>{inner}</div>
                    ) : isExternal ? (
                      <a href={target} {...extProps(target)} {...rowProps}>{inner}</a>
                    ) : (
                      <Link to={target} {...rowProps}>{inner}</Link>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="ministry-stage" aria-hidden="true">
              {ministries.map((m, i) => (
                <div key={i} className={`ministry-stage-img${i === active ? " is-on" : ""}`}>
                  {images[i] ? (
                    <MediaTile image={images[i]} width={1000} sizes="(max-width: 900px) 0px, 40vw" />
                  ) : (
                    <span className="media-tile media-demo" style={{ "--h": FALLBACK_HUES[i % FALLBACK_HUES.length] }} />
                  )}
                </div>
              ))}
              <span className="ministry-stage-cap">{ministries[active]?.kind || ministries[active]?.title}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
