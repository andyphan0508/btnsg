import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PiArrowRight, PiCalendarBlank, PiChatCircleText, PiClock, PiMapPin, PiUserCircle } from "react-icons/pi";
import PageHero from "../components/PageHero.jsx";
import { AlbumSections, PostsSection, PrayerSection } from "../components/ActivityExtras.jsx";
import PhotoStrip from "../components/PhotoStrip.jsx";
import Markdown from "../components/Markdown.jsx";
import NotFound from "../components/NotFound.jsx";
import { activityList } from "../lib/activities.js";
import { openContactPanel } from "../lib/contact.js";
import { imageUrl, loadImages, withTag } from "../lib/gallery.js";
import { iconFor } from "../lib/icons.js";
import { extProps, normLink } from "../lib/links.js";
import { useSiteContent } from "../lib/siteContent.js";
import { t } from "../lib/i18n.js";

/** Tên nút theo trang liên quan (link đặt ở dashboard). */
const RELATED_LABELS = {
  "/bai-giang": "Xem bài giảng",
  "/video": "Xem video",
  "/muc-vu": "Xem mục vụ",
  "/gioi-thieu": "Về Ban Thanh Niên",
};

export default function ActivityDetail() {
  const { slug } = useParams();
  const content = useSiteContent();
  const [library, setLibrary] = useState([]);
  const all = activityList();
  const item = all.find((a) => a.slug === slug);

  useEffect(() => {
    let alive = true;
    loadImages()
      .then((images) => alive && setLibrary(images))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!item) return <NotFound />;

  // Cùng thứ tự ưu tiên với thẻ ở Schedule: ảnh riêng → ảnh mới nhất mang tag (không có thì PageHero tự chọn ảnh).
  const tagged = withTag(library, item.tag)[0];
  const heroImg = item.image || (tagged ? imageUrl(tagged, 1600) : "");
  // Nơi Ban nhóm (như chân trang) trước, địa chỉ nhà thờ sau.
  const place = item.place || content.church.room || content.church.address;
  const others = all.filter((a) => a.slug !== item.slug);
  const related = String(item.link || "").trim();
  const relatedLink = related && normLink(related).href !== "/sinh-hoat" ? normLink(related) : null;
  const Icon = iconFor(item.icon);

  const facts = [
    [PiCalendarBlank, "Ngày", item.day],
    [PiClock, "Giờ", item.time],
    [PiMapPin, "Địa điểm", place],
    [PiUserCircle, "Phụ trách", item.leader],
  ].filter(([, , value]) => String(value || "").trim());

  return (
    <>
      <PageHero
        eyebrow={item.main ? t("Buổi nhóm chính") : undefined}
        title={item.what}
        lead={item.note}
        image={heroImg}
        theme={content.activities.pageHeroTheme}
        seed={item.path}
      />
      <main className="activity-main">
        <section className="section section-tight">
          <div className="wrap activity-wrap">
            <ul className="activity-facts sfx-rise" aria-label={t("Thông tin hoạt động")}>
              {facts.map(([FactIcon, label, value]) => (
                <li key={label} className="activity-fact glass">
                  <span className="activity-fact-icon" aria-hidden="true">
                    <FactIcon size={20} />
                  </span>
                  <span>
                    <small>{t(label)}</small>
                    <strong>{value}</strong>
                  </span>
                </li>
              ))}
            </ul>

            <article className="activity-body glass sfx-rise">
              <h2 className="activity-body-title">
                <Icon aria-hidden="true" size={22} /> {t("Về hoạt động này")}
              </h2>
              {String(item.detail || "").trim() ? (
                <Markdown content={item.detail} />
              ) : (
                <p className="activity-empty">{t("Ban đang cập nhật thông tin chi tiết cho hoạt động này.")}</p>
              )}
              <div className="activity-cta">
                <button type="button" className="btn btn-sun" onClick={openContactPanel}>
                  <PiChatCircleText aria-hidden="true" /> {t("Nhắn tin cho Ban")}
                </button>
                {relatedLink &&
                  (relatedLink.external ? (
                    <a className="btn ghost" href={relatedLink.href} {...extProps(relatedLink.href)}>
                      {t(RELATED_LABELS[relatedLink.href] || "Xem thêm")} <PiArrowRight aria-hidden="true" />
                    </a>
                  ) : (
                    <Link className="btn ghost" to={relatedLink.href}>
                      {t(RELATED_LABELS[relatedLink.href] || "Xem thêm")} <PiArrowRight aria-hidden="true" />
                    </Link>
                  ))}
              </div>
            </article>

            <PrayerSection item={item} />
          </div>
        </section>

        <PostsSection tag={String(item.postTag || "").trim()} />
        <AlbumSections tags={item.galleryTags} library={library} />

        {item.tag && <PhotoStrip title={t("Khoảnh khắc: {name}", { name: item.what })} tag={item.tag} seed={item.path} />}

        {others.length > 0 && (
          <section className="section section-tight activity-others-section">
            <div className="wrap activity-wrap">
              <div className="section-split-head">
                <h2>{t("Các sinh hoạt khác")}</h2>
                <Link className="btn ghost" to="/sinh-hoat">
                  {t("Xem cả lịch tuần")} <PiArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <ul className="activity-others">
                {others.map((a) => {
                  const OtherIcon = iconFor(a.icon);
                  return (
                    <li key={a.slug}>
                      <Link to={a.path} className="activity-other glass">
                        <span className="activity-fact-icon" aria-hidden="true">
                          <OtherIcon size={20} />
                        </span>
                        <span>
                          <strong>{a.what}</strong>
                          <small>{[a.day, a.time].filter(Boolean).join(" · ")}</small>
                        </span>
                        <PiArrowRight aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
