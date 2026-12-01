import { useState } from "react";
import { PiBank, PiCheck, PiCopy, PiHandHeart, PiQrCode } from "react-icons/pi";
import PageHero from "../components/PageHero.jsx";
import CustomBlocks from "../components/CustomBlocks.jsx";
import { content } from "../lib/siteContent.js";
import { toSiteImageUrl } from "@btnsg/shared";
import { t } from "../lib/i18n.js";

/** Một dòng thông tin có nút chép (số tài khoản, nội dung chuyển khoản). */
function CopyRow({ label, value, mono }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* trình duyệt chặn clipboard — người dùng vẫn chọn chữ để chép tay được */
    }
  };
  return (
    <div className="give-row">
      <span className="give-row-label">{label}</span>
      <span className={`give-row-value${mono ? " is-mono" : ""}`}>{value}</span>
      <button
        type="button"
        className={`give-copy${copied ? " is-done" : ""}`}
        onClick={copy}
        aria-label={copied ? t("Đã chép") : t("Chép {label}", { label: label.toLowerCase() })}
      >
        {copied ? <PiCheck aria-hidden="true" /> : <PiCopy aria-hidden="true" />}
        <span>{copied ? t("Đã chép") : t("Chép")}</span>
      </button>
    </div>
  );
}

export default function Giving() {
  const { givingPage: page, givingAccounts } = content;
  const accounts = (givingAccounts || []).filter((a) => a.accountNumber || a.qr);

  return (
    <>
      <PageHero title={page.pageTitle} lead={page.pageLead} image={page.pageImage} theme={page.pageHeroTheme} />
      <main>
        <section className="section">
          <div className="wrap give">
            <div className="give-intro sfx-rise">
              <span className="give-badge" aria-hidden="true">
                <PiHandHeart />
              </span>
              {page.intro && <p className="lead">{page.intro}</p>}
              {page.verse && (
                <blockquote className="give-verse">
                  <p>“{page.verse}”</p>
                  {page.verseRef && <cite>{page.verseRef}</cite>}
                </blockquote>
              )}
            </div>

            {accounts.length > 0 ? (
              <div className={`give-grid${accounts.length === 1 ? " is-single" : ""}`}>
                {accounts.map((a, i) => {
                  const qr = toSiteImageUrl(a.qr, 900);
                  return (
                    <article className={`give-card glass sfx-rise${qr ? "" : " no-qr"}`} style={{ "--i": i }} key={i}>
                      {qr ? (
                        <a className="give-qr" href={qr} target="_blank" rel="noopener noreferrer" title={t("Mở ảnh QR lớn")}>
                          <img src={qr} alt={t("Mã QR chuyển khoản {bank}", { bank: a.bank || "" })} loading="lazy" decoding="async" />
                          <span className="give-qr-hint">
                            <PiQrCode aria-hidden="true" /> {t("Quét bằng app ngân hàng")}
                          </span>
                        </a>
                      ) : null}
                      <div className="give-info">
                        {a.label && <span className="give-label">{a.label}</span>}
                        {a.bank && (
                          <h3>
                            <PiBank aria-hidden="true" /> {a.bank}
                          </h3>
                        )}
                        {a.accountName && <p className="give-name">{a.accountName}</p>}
                        <CopyRow label={t("Số tài khoản")} value={a.accountNumber} mono />
                        <CopyRow label={t("Nội dung")} value={a.transferNote} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="give-empty glass sfx-rise">{t("Ban đang cập nhật thông tin dâng hiến. Bạn có thể dâng trực tiếp tại buổi nhóm Chúa Nhật.")}</p>
            )}

            {page.note && <p className="give-note sfx-rise">{page.note}</p>}
          </div>
        </section>
        <CustomBlocks page="giving" />
      </main>
    </>
  );
}
