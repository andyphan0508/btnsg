import { toSiteImageUrl } from "@btnsg/shared";
import { content } from "../lib/siteContent.js";
import { Rich } from "../lib/rich.jsx";
import EmptyState from "./EmptyState.jsx";

import { t } from "../lib/i18n.js";
/** Chữ cái đầu của tên gọi (từ cuối trong họ tên tiếng Việt). */
const initial = (name) => name.trim().split(/\s+/).pop()?.charAt(0) ?? "";

/**
 * Ban Điều Hành: Trưởng Ban chiếm 2 ô + 10 thẻ = 12 ô — khớp đủ lưới 4, 3 và 2 cột.
 */
export default function Board() {
  const { about, board } = content;
  // Có ít nhất một ảnh chân dung → cả lưới dùng thẻ dọc 3:4 (ai chưa có ảnh thì ô chữ cái cùng cỡ).
  const hasPhoto = board.some((m) => toSiteImageUrl(m.photo));

  return (
    <section className="section section-tight">
      <div className="wrap">
        <header className="sec-head">
          <h2>
            <Rich text={about.boardTitle} />
          </h2>
          <p className="lead">{about.boardLead}</p>
        </header>

        {board.length === 0 ? (
          <EmptyState
            icon="default"
            compact
            title={t("Chưa cập nhật danh sách Ban Điều Hành")}
            description={t("Thông tin các thành viên Ban Điều Hành sẽ sớm được cập nhật tại đây.")}
          />
        ) : (
          <div className={`board${hasPhoto ? " has-photo" : ""}`}>
            {board.map((member, i) => (
              <article
                className={`member glass sfx-rise${i === 0 ? " is-lead" : ""}`}
                style={{ "--i": i % 4, "--h": (i * 29 + 12) % 360 }}
                key={i}
              >
                {hasPhoto ? (
                  <div className="member-photo">
                    {toSiteImageUrl(member.photo, 900) ? (
                      <img
                        src={toSiteImageUrl(member.photo, 900)}
                        alt={member.name}
                        width="300"
                        height="400"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span aria-hidden="true">{initial(member.name)}</span>
                    )}
                  </div>
                ) : (
                  <span className="member-avatar" aria-hidden="true">
                    {initial(member.name)}
                  </span>
                )}
                <div>
                  <h3>{member.name}</h3>
                  <span className="member-role">{member.role}</span>
                  <div className="member-duties">
                    {member.duties.map((duty) => (
                      <span key={duty}>{duty}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
