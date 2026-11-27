import ScrubText from "./ScrubText.jsx";
import { content } from "../lib/siteContent.js";
import { Rich, scrubParts } from "../lib/rich.jsx";

import { t } from "../lib/i18n.js";
export default function Intro() {
  const { about, stats, nameTimeline } = content;

  return (
    <>
      <section className="section">
        <div className="wrap story">
          <header className="sec-head story-head">
            <h2>
              <Rich text={about.storyTitle} />
            </h2>
            <p className="lead">{about.storyLead}</p>
          </header>
          <ScrubText className="story-prose" parts={scrubParts(about.story)} />
        </div>

        <div className="wrap stats">
          {stats.map((s, i) => (
            <div className="stat glass" key={i}>
              <span className="stat-num">{s.num}</span>
              <p className="stat-label">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section section-tight">
        <div className="wrap">
          <header className="sec-head">
            <h2>
              <Rich text={about.timelineTitle} />
            </h2>
          </header>
          <div className="timeline">
            <span className="timeline-line" aria-hidden="true" />
            <ol className="timeline-list">
              {nameTimeline.map((step, i) => (
                <li className={`timeline-card glass${step.current ? " is-current" : ""}`} key={i}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <span className="timeline-era">{step.era}</span>
                  <h3>{step.name}</h3>
                  <p>{step.note}</p>
                  {step.current && <span className="live-chip">{t("Hiện tại")}</span>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}
