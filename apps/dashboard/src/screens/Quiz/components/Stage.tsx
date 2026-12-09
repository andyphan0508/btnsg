// Màn chiếu (máy chiếu / màn hình thứ 2): chỉ hiện dữ liệu công khai — mã phòng + QR, câu hỏi + ảnh thật lớn,
// đáp án khi đã công bố, bảng điểm vòng, "Đang tổng kết…" rồi bục vinh quang.
// Vẽ trên khung cố định 1920×1080 rồi phóng/thu cho vừa màn → máy chiếu 720p / 1080p / 4K / 4:3 nhìn y như nhau.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import qrcode from 'qrcode-generator';
import { FiAward, FiCheck, FiSmartphone } from 'react-icons/fi';
import { imageUrl } from '../../../lib/images';
import { resultsOf, type QuizTheme } from '../../../api/quizApi';
import { PUBLIC_LANDING_URL } from '../../../components/FacebookShareModal';
import { fmtPin, fmtTime, useCountdown, type RoomQ, type RoomState, type TopRow } from '../useRoom';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Phần công khai của state — bảng điều khiển (chế độ 1 màn hình) cũng chỉ đưa phần này lên màn chiếu. */
export type StageView = Pick<RoomState, 'phase' | 'title' | 'total' | 'q' | 'receivedAt'> & {
  podium: boolean;
  top: TopRow[];
  names: string[];
  answered: number;
  theme?: QuizTheme;
};

export function stageView(s: RoomState): StageView {
  const roster = s.roster;
  const podium = s.phase === 'final' && s.podium === true;
  return {
    phase: s.phase,
    title: s.title,
    total: s.total,
    q: s.q, // máy chủ không bao giờ để đáp án trong q khi đang hỏi (đáp án riêng của host nằm ở peek)
    receivedAt: s.receivedAt,
    podium,
    // Bảng điều khiển có top cả lúc đang tổng kết → chỉ đưa lên màn chiếu khi đã bấm "Hiện xếp hạng".
    top: s.phase === 'round' || podium ? s.top ?? [] : [],
    names: s.names ?? (roster ?? []).filter((p) => p.status !== 'left').map((p) => p.name), // names theo thứ tự vào phòng
    answered: s.answered ?? 0,
    theme: s.theme,
  };
}

/** Cỡ chữ theo độ dài: câu dài thu nhỏ dần để vẫn nằm gọn trong khung. */
const sizeBy = (len: number, base: number) => Math.round(base * (len <= 60 ? 1 : len <= 120 ? 0.82 : len <= 200 ? 0.68 : len <= 320 ? 0.56 : 0.48));

export default function Stage({ view, pin }: { view: StageView; pin: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useLayoutEffect(() => {
    const el = boxRef.current!;
    const fit = () => setK(Math.min(el.clientWidth / 1920, el.clientHeight / 1080));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { phase, q, theme } = view;
  const look = {
    transform: `translate(-50%, -50%) scale(${k})`,
    ...(theme?.accent && { '--qs-accent': theme.accent }),
    ...(theme?.background && { '--qs-bg': `url("${imageUrl(theme.background)}")`, '--qs-dim': theme.dim ?? 0.55 }),
  } as CSSProperties;
  return (
    <div className="qs" ref={boxRef}>
      <div className={`qs-canvas is-${phase}${theme?.background ? ' has-bg' : ''}`} style={look}>
        {phase === 'lobby' && <Lobby view={view} pin={pin} />}
        {q && (phase === 'question' || phase === 'reveal') && <QuestionStage view={view} q={q} pin={pin} />}
        {phase === 'round' && <RoundBoard view={view} />}
        {phase === 'final' && (view.podium ? <Podium view={view} /> : <Summing title={view.title} />)}
      </div>
    </div>
  );
}

const joinUrl = (pin: string) => `${PUBLIC_LANDING_URL}/do-vui?pin=${pin}`;
const shortUrl = `${PUBLIC_LANDING_URL.replace(/^https?:\/\//, '')}/do-vui`;

function Lobby({ view, pin }: { view: StageView; pin: string }) {
  const qrSvg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(joinUrl(pin));
    qr.make();
    return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  }, [pin]);
  const n = view.names.length;
  return (
    <div className="qs-lobby">
      <h1 className="qs-lobby-title">{view.title}</h1>
      <div className="qs-join">
        <div className="qs-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div>
          <p className="qs-step">Quét mã QR hoặc vào</p>
          <p className="qs-url">{shortUrl}</p>
          <p className="qs-step">rồi nhập mã phòng</p>
          <p className="qs-pin">{fmtPin(pin)}</p>
        </div>
      </div>
      <div className="qs-wall">
        <p className="qs-wall-count">
          <b>{n}</b> người đã vào
        </p>
        {/* Người mới vào đứng đầu; đông quá thì tên cũ nhất bị khuất (đã có tổng số ở trên). */}
        <div className={`qs-names${n > 60 ? ' is-s' : n > 30 ? ' is-m' : ''}`}>
          {n === 0 && <p className="qs-wait">Đang chờ người chơi vào…</p>}
          {[...view.names].reverse().map((name, i) => (
            <span key={`${name}-${n - i}`} className="qs-name">
              {name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function QuestionStage({ view, q, pin }: { view: StageView; q: RoomQ; pin: string }) {
  const remaining = useCountdown(view);
  const reveal = view.phase === 'reveal';
  return (
    <div className="qs-question">
      <div className="qs-top">
        <span className="qs-tag">
          {q.roundTitle && `${q.roundTitle} · `}Câu {q.index + 1}/{view.total}
        </span>
        {q.points === 0 && <span className="qs-tag is-soft">Không tính điểm</span>}
        {q.points > 1000 && <span className="qs-tag is-gold">Điểm gấp đôi</span>}
        <span className="qs-spacer" />
        {reveal ? (
          <span className="qs-revealed">
            <FiCheck /> Đáp án
          </span>
        ) : (
          <span className="qs-timer" style={{ '--p': remaining / (q.time * 1000) } as CSSProperties}>
            {Math.ceil(remaining / 1000)}
          </span>
        )}
      </div>
      <QuestionBody q={q} reveal={reveal} />
      <div className="qs-foot">
        <span>
          Vào chơi: <b>{shortUrl}</b> · mã <b>{fmtPin(pin)}</b>
        </span>
        {reveal ? (
          q.scripture && <span className="qs-scripture">{q.scripture}</span>
        ) : (
          <span className="qs-progress">
            <b>{view.answered}</b>/{Math.max(view.names.length, view.answered)} đã trả lời
          </span>
        )}
      </div>
    </div>
  );
}

/** Nội dung câu theo dạng; reveal = đã công bố (hiện đáp án + thống kê). */
function QuestionBody({ q, reveal }: { q: RoomQ; reveal: boolean }) {
  const type = q.type ?? 'choice';
  const hasImage = Boolean(q.image);
  const big = type === 'choice' || type === 'text' || type === 'ref';
  const promptStyle = { fontSize: sizeBy(q.prompt.length, hasImage ? (big ? 64 : 48) : big ? 88 : 56) };
  const stats = q.stats;
  return (
    <div className={`qs-body type-${type}${hasImage ? ' has-image' : ''}`}>
      <div className="qs-head">
        {hasImage && (
          <div className="qs-image-box">
            <img src={imageUrl(q.image!)} alt="" />
          </div>
        )}
        <div className="qs-head-text">
          {type === 'ref' && <p className="qs-kicker">Câu Kinh Thánh này ở đâu?</p>}
          <h1 className={`qs-prompt${type === 'ref' ? ' is-verse' : ''}`} style={promptStyle}>
            {type === 'ref' ? `“${q.prompt}”` : q.prompt}
          </h1>
          {(type === 'text' || type === 'ref') &&
            (reveal ? (
              <div className="qs-answer">
                <span className="qs-answer-main">{q.answers?.[0]}</span>
                {(q.answers?.length ?? 0) > 1 && <span className="qs-answer-alt">Cũng đúng: {q.answers!.slice(1).join(' · ')}</span>}
              </div>
            ) : (
              <p className="qs-instruction">
                <FiSmartphone /> {type === 'ref' ? 'Ghi địa chỉ (VD: Giăng 3:16) trên điện thoại' : 'Gõ câu trả lời trên điện thoại'}
              </p>
            ))}
        </div>
      </div>

      {type === 'choice' && <Options q={q} reveal={reveal} />}

      {type === 'blanks' && (
        <>
          <p className="qs-sentence" style={{ fontSize: sizeBy((q.parts ?? []).join('').length + 20, hasImage ? 48 : 62) }}>
            {(() => {
              let n = 0;
              return (q.parts ?? []).map((part, i) => {
                if (part !== null) return <span key={i}>{part}</span>;
                const k = n++;
                return (
                  <span key={i} className={`qs-blank${reveal ? ' is-filled' : ''}`}>
                    {reveal ? q.blanks?.[k] : k + 1}
                  </span>
                );
              });
            })()}
          </p>
          {!reveal && (
            <div className="qs-bank">
              {(q.bank ?? []).map((w, i) => (
                <span key={i}>{w}</span>
              ))}
            </div>
          )}
        </>
      )}

      {type === 'match' && (
        <div className={`qs-match${(q.left?.length ?? 0) > 4 ? ' is-many' : ''}`}>
          {(q.left ?? []).map((l, i) => (
            <div key={i} className="qs-match-row">
              <span className="qs-match-left">{reveal ? l : `${i + 1}. ${l}`}</span>
              <span className="qs-match-arrow">{reveal ? '→' : ''}</span>
              <span className={`qs-match-right${reveal ? ' is-correct' : ''}`}>
                {reveal ? q.right?.[q.key?.[i] ?? 0] : `${LETTERS[i] ?? String.fromCharCode(65 + i)}. ${q.right?.[i] ?? ''}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {reveal && stats && type !== 'choice' && (
        <p className="qs-stat">
          <b>{stats.right}</b>/{stats.answered} người đúng{stats.partial ? ` · ${stats.partial} người đúng một phần` : ''}
        </p>
      )}
    </div>
  );
}

function Options({ q, reveal }: { q: RoomQ; reveal: boolean }) {
  const options = q.options ?? [];
  const longest = Math.max(0, ...options.map((o) => o.length));
  const counts = q.counts ?? [];
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className={`qs-options n${options.length}`} style={{ fontSize: longest <= 30 ? 46 : longest <= 60 ? 38 : longest <= 120 ? 31 : 26 }}>
      {options.map((opt, i) => (
        <div key={i} className={`qs-opt opt-${i}${reveal ? (i === q.correct ? ' is-correct' : ' is-wrong') : ''}`}>
          <span className="qs-letter">{LETTERS[i]}</span>
          <span className="qs-opt-text">{opt}</span>
          {reveal && (
            <span className="qs-opt-count">
              {i === q.correct && <FiCheck />} {counts[i] ?? 0}
              <i style={{ width: `${((counts[i] ?? 0) / total) * 100}%` }} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function RoundBoard({ view }: { view: StageView }) {
  return (
    <div className="qs-board">
      <h1>Bảng điểm sau {view.q?.roundTitle ?? 'vòng'}</h1>
      <ol className="qs-rank">
        {view.top.slice(0, 5).map((p, i) => (
          <li key={`${p.name}-${i}`} style={{ animationDelay: `${i * 0.08}s` }}>
            <span className="qs-rank-n">{i + 1}</span>
            <span className="qs-rank-name">{p.name}</span>
            <small>{p.correct} câu đúng</small>
            <small>{fmtTime(p.time)}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Summing({ title }: { title: string }) {
  return (
    <div className="qs-summing">
      <p className="qs-kicker">{title}</p>
      <h1>
        Đang tổng kết<span className="qs-dots">…</span>
      </h1>
      <p>Ai trả lời đúng nhiều nhất và nhanh nhất sẽ lên bục vinh quang!</p>
    </div>
  );
}

function Podium({ view }: { view: StageView }) {
  const top = view.top;
  const opts = resultsOf(view.theme);
  const meta = (p: TopRow) =>
    [
      `${p.correct}/${view.total} câu đúng`,
      opts.showTime && fmtTime(p.time),
      opts.showScore && `${p.score.toLocaleString('vi-VN')} điểm`,
    ]
      .filter(Boolean)
      .join(' · ');
  // Thứ tự đứng 2 · 1 · 3 như bục trao giải; hiện dần hạng 3 → 2 → 1.
  const order = [1, 0, 2].filter((i) => top[i]);
  const delay = [2.6, 1.4, 0.3];
  return (
    <div className="qs-final">
      <h1>{opts.title}</h1>
      <div className="qs-podium">
        {order.map((i) => (
          <div key={i} className={`qs-place qs-place-${i + 1}`} style={{ '--d': `${delay[i]}s` } as CSSProperties}>
            <div className="qs-pod-info">
              <span className="qs-pod-name">{top[i].name}</span>
              <span className="qs-pod-meta">{meta(top[i])}</span>
            </div>
            <div className="qs-pod-block">{i === 0 ? <FiAward /> : i + 1}</div>
          </div>
        ))}
        {top.length === 0 && <p className="qs-wait">Chưa có ai trong bảng xếp hạng.</p>}
      </div>
      {top.length > 3 && opts.listCount > 3 && (
        <ol className="qs-rest">
          {top.slice(3, opts.listCount).map((p, i) => (
            <li key={`${p.name}-${i}`}>
              <span className="qs-rank-n">{i + 4}</span>
              <span className="qs-rank-name">{p.name}</span>
              <small>{meta(p)}</small>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
