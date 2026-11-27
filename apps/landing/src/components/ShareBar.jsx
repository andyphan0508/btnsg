import { useState } from "react";
import {
  PiChatCircleDots,
  PiCheck,
  PiEnvelopeSimple,
  PiFacebookLogo,
  PiLink,
  PiShareNetwork,
  PiTelegramLogo,
} from "react-icons/pi";
import { buildShareLinks, formatShareText } from "@btnsg/shared";

import { t } from "../lib/i18n.js";
export default function ShareBar({
  url,
  title = "",
  description = "",
  compact = false,
  label = t("Chia sẻ"),
}) {
  const [copied, setCopied] = useState(false);
  const [zaloHint, setZaloHint] = useState(false);

  const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const links = buildShareLinks({ url: shareUrl, title, description });
  const shareText = formatShareText({ url: shareUrl, title, description });
  const hasNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const shareZalo = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setZaloHint(true);
      setTimeout(() => setZaloHint(false), 3000);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
    window.open(links.zaloWeb, "_blank", "noopener,noreferrer");
  };

  const triggerNative = async () => {
    if (!hasNativeShare) {
      copyLink();
      return;
    }
    try {
      await navigator.share({ title, text: description, url: shareUrl });
    } catch {
      // Người dùng hủy chia sẻ
    }
  };

  return (
    <div className={`share-bar${compact ? " is-compact" : ""}`} aria-label={label}>
      {!compact && <span className="share-bar-label">{label}</span>}
      <div className="share-bar-actions">
        <a
          className="share-chip is-facebook"
          href={links.facebook}
          target="_blank"
          rel="noopener noreferrer"
          title={t("Chia sẻ lên Facebook")}
        >
          <PiFacebookLogo size={16} />
          <span>Facebook</span>
        </a>

        <button
          type="button"
          className="share-chip is-zalo"
          onClick={shareZalo}
          title={t("Sao chép & mở Zalo để gửi")}
        >
          <PiChatCircleDots size={16} />
          <span>{zaloHint ? t("Đã chép — dán vào Zalo") : "Zalo"}</span>
        </button>

        <a
          className="share-chip"
          href={links.telegram}
          target="_blank"
          rel="noopener noreferrer"
          title={t("Chia sẻ qua Telegram")}
        >
          <PiTelegramLogo size={16} />
          {!compact && <span>Telegram</span>}
        </a>

        {!compact && (
          <a
            className="share-chip"
            href={links.email}
            title={t("Gửi qua Email")}
          >
            <PiEnvelopeSimple size={16} />
            <span>Email</span>
          </a>
        )}

        <button
          type="button"
          className={`share-chip${copied ? " is-done" : ""}`}
          onClick={copyLink}
          title={t("Sao chép đường dẫn")}
        >
          {copied ? <PiCheck size={16} /> : <PiLink size={16} />}
          <span>{copied ? t("Đã chép link") : t("Chép link")}</span>
        </button>

        {hasNativeShare && (
          <button
            type="button"
            className="share-chip"
            onClick={triggerNative}
            title={t("Chia sẻ qua ứng dụng khác")}
          >
            <PiShareNetwork size={16} />
            {!compact && <span>{t("Khác")}</span>}
          </button>
        )}
      </div>
    </div>
  );
}
