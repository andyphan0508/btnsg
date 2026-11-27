import { useState } from "react";
import { PiArrowRight, PiMusicNotes, PiQuotes } from "react-icons/pi";
import ScrubText from "./ScrubText.jsx";
import SongModal from "./SongModal.jsx";
import { content } from "../lib/siteContent.js";

import { t } from "../lib/i18n.js";
/** Chủ đề năm: câu Kinh Thánh chủ đề & nút bài hát khẩu hiệu mở popup lời + sheet nhạc. */
export default function ThemeYear() {
  const { themeYear } = content;
  const [songOpen, setSongOpen] = useState(false);

  return (
    <section className="section theme-year">
      <div className="wrap">
        <p className="chip theme-kicker">{themeYear.eyebrow}</p>
        <h2 className="theme-title">{themeYear.title}</h2>

        <figure className="verse-card glass sfx-tilt">
          <PiQuotes className="verse-mark" aria-hidden="true" />
          <ScrubText
            as="blockquote"
            className="verse-text"
            parts={[themeYear.verse.trim().replace(/^["“]|["”]$/g, "")]}
          />
          <figcaption>— {themeYear.ref}</figcaption>
        </figure>

        <button
          type="button"
          className="chip theme-song theme-song-btn"
          onClick={() => setSongOpen(true)}
        >
          <PiMusicNotes aria-hidden="true" />
          <span>
            {t("Bài hát khẩu hiệu:")} <strong>{themeYear.song}</strong>
          </span>
          <span className="theme-song-cta">
            {t("Xem lời & sheet")} <PiArrowRight size={14} aria-hidden="true" />
          </span>
        </button>
      </div>

      <SongModal isOpen={songOpen} onClose={() => setSongOpen(false)} themeYear={themeYear} />
    </section>
  );
}
