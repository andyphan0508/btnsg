import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  PiArrowSquareOut,
  PiCheck,
  PiCopy,
  PiFileText,
  PiMusicNotes,
  PiX,
} from "react-icons/pi";
import { parseVideoEmbed, toSiteImageUrl } from "@btnsg/shared";
import { useScrollLock } from "../lib/scroll.js";

import { t } from "../lib/i18n.js";
function resolveSheetKind(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return { type: "none", embedUrl: "", openUrl: "" };

  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/|.*[?&]id=)([\w-]{20,})/);
  if (driveMatch?.[1]) {
    const id = driveMatch[1];
    return {
      type: "iframe",
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      openUrl: `https://drive.google.com/file/d/${id}/view`,
    };
  }

  if (/\.pdf(\?|$|#)/i.test(url)) {
    return { type: "iframe", embedUrl: url, openUrl: url };
  }

  const imgUrl = toSiteImageUrl(url, 1800);
  if (imgUrl) {
    return { type: "image", embedUrl: imgUrl, openUrl: imgUrl };
  }

  return { type: "iframe", embedUrl: url, openUrl: url };
}

export default function SongModal({ isOpen, onClose, themeYear }) {
  useScrollLock(isOpen);
  const [tab, setTab] = useState("lyrics");
  const [copied, setCopied] = useState(false);

  const lyrics = String(themeYear?.songLyrics || "").trim();
  const sheetUrl = String(themeYear?.songSheetUrl || "").trim();
  const audioUrl = String(themeYear?.songAudioUrl || "").trim();
  const sheet = resolveSheetKind(sheetUrl);
  const audioEmbed = audioUrl ? parseVideoEmbed(audioUrl) : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    setTab(lyrics || sheet.type === "none" ? "lyrics" : "sheet");
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, lyrics, sheet.type, onClose]);

  if (!isOpen) return null;

  const copyLyrics = async () => {
    if (!lyrics) return;
    try {
      await navigator.clipboard.writeText(`${themeYear?.song || ""}\n\n${lyrics}`.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const modal = (
    <div
      className="song-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={themeYear?.song || t("Bài hát khẩu hiệu")}
    >
      <div className="song-modal-card">
        <div className="song-modal-head">
          <div className="song-modal-title-wrap">
            <span className="song-modal-eyebrow">
              <PiMusicNotes size={15} aria-hidden="true" />
              {themeYear?.songAuthor || t("Bài hát khẩu hiệu")}
            </span>
            <h3>{themeYear?.song || t("Bài hát khẩu hiệu năm")}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t("Đóng")}>
            <PiX size={18} />
          </button>
        </div>

        <div className="song-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "lyrics"}
            className={`song-tab-btn${tab === "lyrics" ? " is-active" : ""}`}
            onClick={() => setTab("lyrics")}
          >
            <PiMusicNotes size={15} aria-hidden="true" />
            <span>{t("Lời bài hát")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "sheet"}
            className={`song-tab-btn${tab === "sheet" ? " is-active" : ""}`}
            onClick={() => setTab("sheet")}
          >
            <PiFileText size={15} aria-hidden="true" />
            <span>{t("Sheet bài hát")}</span>
          </button>
        </div>

        <div className="song-modal-body">
          {audioUrl && (
            <div className="song-audio-box">
              {audioEmbed ? (
                <div className="song-audio-iframe">
                  <iframe
                    src={audioEmbed.embedUrl}
                    title={themeYear?.song || t("Nghe bài hát")}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
              ) : (
                <audio controls preload="metadata" src={audioUrl} style={{ width: "100%" }} />
              )}
            </div>
          )}

          {tab === "lyrics" ? (
            <div className="song-lyrics-panel">
              {lyrics ? (
                <>
                  <div className="song-lyrics-actions">
                    <button type="button" className="chip" onClick={copyLyrics}>
                      {copied ? <PiCheck size={14} /> : <PiCopy size={14} />}
                      <span>{copied ? t("Đã chép lời bài hát") : t("Sao chép lời bài hát")}</span>
                    </button>
                  </div>
                  <div className="song-lyrics-box">{lyrics}</div>
                </>
              ) : (
                <div className="song-empty-box">
                  <p>{t("Chưa cập nhật lời bài hát chi tiết.")}</p>
                  <span>{t("Ban Điều Hành có thể nhập lời bài hát ở Dashboard → Trình điều chỉnh → Chủ đề năm & Bài hát.")}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="song-sheet-panel">
              {sheet.type === "none" ? (
                <div className="song-empty-box">
                  <p>{t("Chưa có bản sheet bài hát.")}</p>
                  <span>{t("Ban Điều Hành có thể tải ảnh hoặc dán link PDF / Google Drive bản nhạc trong Dashboard.")}</span>
                </div>
              ) : (
                <>
                  <div className="song-lyrics-actions">
                    <a
                      href={sheet.openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chip"
                    >
                      <PiArrowSquareOut size={15} aria-hidden="true" />
                      <span>{t("Mở / tải sheet bản gốc")}</span>
                    </a>
                  </div>
                  {sheet.type === "image" ? (
                    <img
                      src={sheet.embedUrl}
                      alt={t("Sheet nhạc {name}", { name: themeYear?.song || "" })}
                      className="song-sheet-img"
                    />
                  ) : (
                    <div className="song-sheet-frame">
                      <iframe src={sheet.embedUrl} title={t("Sheet nhạc {name}", { name: themeYear?.song || "" })} />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
