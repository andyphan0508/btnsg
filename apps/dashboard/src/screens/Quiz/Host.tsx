// Màn hình host (chiếu lên máy chiếu): mã phòng + QR, danh sách người vào, câu hỏi + đếm giờ, đáp án, bảng điểm.
// Nằm ngoài khung dashboard (không sidebar) để chiếu toàn màn hình.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import { FiAward, FiCheck, FiMaximize, FiMinimize, FiUsers, FiX } from 'react-icons/fi';
import { quizApi, quizSocketUrl, type QuestionType, type QuizGame } from '../../api/quizApi';
import { imageUrl } from '../../lib/images';
import { PUBLIC_LANDING_URL } from '../../ui/FacebookShareModal';
import { useDialog } from '../../ui/DialogProvider';
import './quiz.css';

type Player = { pid: string; name: string; score: number; correct: number; online: boolean; answered?: boolean };
type HostState = {
  receivedAt?: number;
  phase: 'lobby' | 'question' | 'reveal' | 'round' | 'final';
  title: string;
  total: number;
  rounds: number;
  players: number;
  q?: {
    index: number;
    round: number;
    roundTitle: string;
    type?: QuestionType;
    prompt: string;
    image?: string;
    options?: string[];
    parts?: (string | null)[];
    bank?: string[];
    left?: string[];
    right?: string[];
    time: number;
    points: number;
    remainingMs: number;
    // Chỉ có sau khi công bố:
    correct?: number;
    counts?: number[];
    answers?: string[];
    blanks?: string[];
    key?: number[];
    scripture?: string;
    stats?: { answered: number; right: number; partial: number };
  };
  roster: Player[];
  answered?: number;
  top?: { name: string; score: number; correct: number }[];
  results?: { startedAt: number | null; endedAt: number; setId: string; questions: NonNullable<QuizGame['results']['questions']> };
};

const LETTERS = ['A', 'B', 'C', 'D'];
const ERRORS: Record<string, string> = {
  'bad-key': 'Máy này không giữ quyền điều khiển phòng (khoá host không đúng).',
  'no-room': 'Phòng không còn (đã quá 12 giờ hoặc bị dọn). Hãy mở phòng mới.',
  closed: 'Phòng đã đóng vì 3 giờ không có hoạt động. Hãy mở phòng mới.',
};

/** Nối WebSocket, tự nối lại khi rớt mạng; ping 25 giây/lần để nhà mạng không cắt kết nối đang rảnh. */
function useRoom(pin: string, hostKey: string | undefined) {
  const [state, setState] = useState<HostState | null>(null);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!hostKey) return undefined;
    let stopped = false;
    let retry = 0;
    let timer: number | undefined;
    let ping: number | undefined;
    const open = () => {
      const ws = new WebSocket(quizSocketUrl(pin));
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setOnline(true);
        ws.send(JSON.stringify({ t: 'host', key: hostKey }));
        ping = window.setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.t === 'state') {
          setState({ ...msg, receivedAt: performance.now() });
          // Đã có kết quả cuối (kèm dữ liệu để lưu) → thôi giữ kết nối.
          if (msg.phase === 'final') {
            stopped = true;
            ws.close();
          }
        }
        if (msg.t === 'error') {
          stopped = true;
          setError(ERRORS[msg.code] || `Lỗi phòng: ${msg.code}`);
        }
      };
      ws.onclose = (e) => {
        setOnline(false);
        window.clearInterval(ping);
        if (stopped || e.code === 4005) return;
        timer = window.setTimeout(open, Math.min(5000, 500 * 2 ** retry++));
      };
    };
    open();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearInterval(ping);
      wsRef.current?.close();
    };
  }, [pin, hostKey]);

  const send = (msg: object) => wsRef.current?.readyState === 1 && wsRef.current.send(JSON.stringify(msg));
  return { state, error, online, send };
}

/** Đếm ngược theo remainingMs máy chủ gửi (không dùng giờ máy, tránh lệch đồng hồ). */
function useCountdown(state: HostState | null) {
  const [now, setNow] = useState(() => performance.now());
  const running = state?.phase === 'question';
  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);
  if (!running || !state?.q) return 0;
  return Math.max(0, state.q.remainingMs - Math.max(0, now - (state.receivedAt ?? now)));
}

const readHost = (pin: string): { hostKey: string; setId: string; title: string } | null => {
  try {
    return JSON.parse(localStorage.getItem(`quiz-host-${pin}`) || 'null');
  } catch {
    return null;
  }
};

export default function QuizHostScreen() {
  const { pin = '' } = useParams();
  const host = useMemo(() => readHost(pin), [pin]);
  const { state, error, online, send } = useRoom(pin, host?.hostKey);
  const remaining = useCountdown(state);
  const { confirm, notify } = useDialog();
  const [full, setFull] = useState(false);
  const [saved, setSaved] = useState(() => localStorage.getItem(`quiz-saved-${pin}`) === '1');
  const [saveError, setSaveError] = useState('');
  const [saveTry, setSaveTry] = useState(0);
  const joinUrl = `${PUBLIC_LANDING_URL}/do-vui?pin=${pin}`;

  const qrSvg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(joinUrl);
    qr.make();
    return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  }, [joinUrl]);

  useEffect(() => {
    const onChange = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Kết thúc → lưu kết quả 1 lần (đánh dấu theo mã phòng để tải lại trang không lưu trùng).
  const results = state?.phase === 'final' ? state.results : undefined;
  useEffect(() => {
    if (!results || !state || saved) return;
    setSaveError('');
    quizApi
      .saveGame({
        setId: results.setId,
        setTitle: state.title,
        pin,
        startedAt: results.startedAt,
        endedAt: results.endedAt,
        results: { leaderboard: state.roster.map(({ name, score, correct }) => ({ name, score, correct })), questions: results.questions },
      })
      .then(() => {
        localStorage.setItem(`quiz-saved-${pin}`, '1');
        setSaved(true);
      })
      .catch((e: Error) => {
        setSaveError(e.message);
        notify(`Chưa lưu được kết quả: ${e.message}`, 'error');
      });
  }, [results, saveTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const end = async () => {
    if (await confirm({ title: 'Kết thúc trò chơi?', message: 'Mọi người sẽ thấy bảng điểm cuối cùng ngay.', confirmLabel: 'Kết thúc', danger: true })) send({ t: 'end' });
  };
  const kick = async (p: Player) => {
    if (await confirm({ title: `Mời "${p.name}" ra khỏi phòng?`, message: 'Người này sẽ không vào lại được phòng này.', confirmLabel: 'Mời ra', danger: true })) {
      send({ t: 'kick', pid: p.pid });
    }
  };

  if (!host || error) {
    return (
      <div className="qh qh-center">
        <h1>{error || 'Máy này không mở phòng này'}</h1>
        <p>Phòng chỉ điều khiển được trên máy đã bấm “Bắt đầu chơi”.</p>
        <Link className="qh-btn" to="/do-kinh-thanh">
          Về danh sách bộ đề
        </Link>
      </div>
    );
  }

  const q = state?.q;
  const phase = state?.phase ?? 'lobby';
  const isLast = q ? q.index === (state?.total ?? 0) - 1 : false;

  return (
    <div className={`qh is-${phase}`}>
      <header className="qh-bar">
        <span className="qh-title">{state?.title ?? host.title}</span>
        {phase !== 'lobby' && (
          <span className="qh-pin-small">
            Mã phòng <b>{pin}</b>
          </span>
        )}
        {phase !== 'final' && <span className={`qh-dot${online ? ' is-on' : ''}`} title={online ? 'Đã kết nối' : 'Đang nối lại…'} />}
        <span className="qh-count">
          <FiUsers /> {state?.players ?? 0}
        </span>
        <button type="button" className="qh-icon" onClick={toggleFull} aria-label="Toàn màn hình">
          {full ? <FiMinimize /> : <FiMaximize />}
        </button>
        {phase !== 'final' && phase !== 'lobby' && (
          <button type="button" className="qh-icon" onClick={end} aria-label="Kết thúc trò chơi" title="Kết thúc">
            <FiX />
          </button>
        )}
        {(phase === 'lobby' || phase === 'final') && (
          <Link className="qh-icon" to="/do-kinh-thanh" aria-label="Thoát" title="Thoát">
            <FiX />
          </Link>
        )}
      </header>

      {!state && <div className="qh-center">Đang kết nối phòng…</div>}

      {state && phase === 'lobby' && (
        <main className="qh-lobby">
          <div className="qh-join">
            <div className="qh-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <div>
              <p className="qh-step">Quét mã QR hoặc vào</p>
              <p className="qh-url">{joinUrl.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</p>
              <p className="qh-step">nhập mã phòng</p>
              <p className="qh-pin">{pin.replace(/(\d{3})(\d{3})/, '$1 $2')}</p>
            </div>
          </div>
          <div className="qh-roster">
            {state.roster.length === 0 && <p className="qh-wait">Đang chờ người chơi vào…</p>}
            {state.roster.map((p) => (
              <button key={p.pid} type="button" className={`qh-chip${p.online ? '' : ' is-off'}`} onClick={() => kick(p)} title="Bấm để mời ra">
                {p.name}
              </button>
            ))}
          </div>
          <div className="qh-actions">
            <button type="button" className="qh-btn" disabled={!state.roster.length} onClick={() => send({ t: 'next' })}>
              Bắt đầu ({state.roster.length} người)
            </button>
          </div>
        </main>
      )}

      {state && q && (phase === 'question' || phase === 'reveal') && (
        <main className="qh-question">
          <div className="qh-q-top">
            <span>
              {state.rounds > 1 && `${q.roundTitle} · `}Câu {q.index + 1}/{state.total}
              {q.points === 0 ? ' · không tính điểm' : q.points > 1000 ? ' · điểm gấp đôi' : ''}
            </span>
            {phase === 'question' ? (
              <span className="qh-timer" style={{ '--p': remaining / (q.time * 1000) } as CSSProperties}>
                {Math.ceil(remaining / 1000)}
              </span>
            ) : (
              <span className="qh-answered">
                <FiCheck /> Đáp án
              </span>
            )}
          </div>
          <QuestionBody q={q} reveal={phase === 'reveal'} />
          {phase === 'reveal' && q.scripture && <p className="qh-scripture">{q.scripture}</p>}
          <div className="qh-actions">
            {phase === 'question' ? (
              <>
                <span className="qh-progress">
                  {state.answered ?? 0}/{state.roster.filter((p) => p.online).length} đã trả lời
                </span>
                <button type="button" className="qh-btn is-ghost" onClick={() => send({ t: 'next' })}>
                  Công bố đáp án
                </button>
              </>
            ) : (
              <button type="button" className="qh-btn" onClick={() => send({ t: 'next' })}>
                {isLast ? 'Xem kết quả' : 'Tiếp tục'}
              </button>
            )}
          </div>
        </main>
      )}

      {state && (phase === 'round' || phase === 'final') && (
        <main className="qh-board">
          <h1>{phase === 'final' ? 'Kết quả chung cuộc' : `Bảng điểm sau ${q?.roundTitle ?? 'vòng'}`}</h1>
          {phase === 'final' && <Podium top={state.top ?? []} />}
          <ol className="qh-rank" start={phase === 'final' ? 4 : 1}>
            {(state.top ?? []).slice(phase === 'final' ? 3 : 0, phase === 'final' ? 8 : 5).map((p, i) => (
              <li key={`${p.name}-${i}`}>
                <span>{p.name}</span>
                <small>{p.correct} câu đúng</small>
                <b>{p.score.toLocaleString('vi-VN')}</b>
              </li>
            ))}
          </ol>
          <div className="qh-actions">
            {phase === 'round' ? (
              <button type="button" className="qh-btn" onClick={() => send({ t: 'next' })}>
                Vòng tiếp theo
              </button>
            ) : (
              <>
                <span className="qh-progress">{saved ? 'Đã lưu kết quả vào dashboard.' : saveError ? 'Chưa lưu được kết quả.' : 'Đang lưu kết quả…'}</span>
                {saveError && !saved && (
                  <button type="button" className="qh-btn is-ghost" onClick={() => setSaveTry((n) => n + 1)}>
                    Lưu lại
                  </button>
                )}
                <Link className="qh-btn" to="/do-kinh-thanh">
                  Về danh sách
                </Link>
              </>
            )}
          </div>
        </main>
      )}
    </div>
  );
}

function Podium({ top }: { top: { name: string; score: number }[] }) {
  // Thứ tự hiển thị 2 · 1 · 3 như bục trao giải.
  const order = [1, 0, 2].filter((i) => top[i]);
  return (
    <div className="qh-podium">
      {order.map((i) => (
        <div key={i} className={`qh-step-${i + 1}`}>
          <span className="qh-pod-name">{top[i].name}</span>
          <span className="qh-pod-score">{top[i].score.toLocaleString('vi-VN')}</span>
          <div className="qh-pod-block">{i === 0 ? <FiAward /> : i + 1}</div>
        </div>
      ))}
    </div>
  );
}

type Q = NonNullable<HostState['q']>;

/** Nội dung câu trên máy chiếu theo dạng câu; reveal = đã công bố (hiện đáp án + thống kê). */
function QuestionBody({ q, reveal }: { q: Q; reveal: boolean }) {
  const type = q.type ?? 'choice';
  const stats = q.stats;
  const statLine = reveal && stats && type !== 'choice' && (
    <p className="qh-stat">
      <b>{stats.right}</b>/{stats.answered} người đúng{stats.partial ? ` · ${stats.partial} người đúng một phần` : ''}
    </p>
  );
  return (
    <>
      <div className={`qh-q-main${q.image ? ' has-image' : ''}`}>
        {q.image && <img className="qh-image" src={imageUrl(q.image)} alt="" />}
        <div className="qh-q-text">
          {type === 'ref' ? (
            <>
              <p className="qh-kicker">Câu Kinh Thánh này ở đâu?</p>
              <h1 className="qh-prompt is-verse">“{q.prompt}”</h1>
            </>
          ) : (
            <h1 className="qh-prompt">{q.prompt}</h1>
          )}
        </div>
      </div>

      {type === 'choice' && (
        <div className={`qh-options n${q.options?.length ?? 0}`}>
          {(q.options ?? []).map((opt, i) => {
            const counts = q.counts ?? [];
            const total = counts.reduce((a, b) => a + b, 0) || 1;
            const verdict = reveal ? (i === q.correct ? ' is-correct' : ' is-wrong') : '';
            return (
              <div key={i} className={`qh-opt opt-${i}${verdict}`}>
                <span className="qh-letter">{LETTERS[i]}</span>
                <span className="qh-opt-text">{opt}</span>
                {reveal && (
                  <span className="qh-opt-count">
                    {i === q.correct && <FiCheck />} {counts[i] ?? 0}
                    <i style={{ width: `${((counts[i] ?? 0) / total) * 100}%` }} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {(type === 'text' || type === 'ref') &&
        (reveal ? (
          <div className="qh-answer">
            <span className="qh-answer-main">{q.answers?.[0]}</span>
            {(q.answers?.length ?? 0) > 1 && <span className="qh-answer-alt">Cũng đúng: {q.answers!.slice(1).join(' · ')}</span>}
          </div>
        ) : (
          <p className="qh-instruction">{type === 'ref' ? 'Ghi địa chỉ (VD: Giăng 3:16) trên điện thoại' : 'Gõ câu trả lời trên điện thoại'}</p>
        ))}

      {type === 'blanks' && (
        <>
          <p className="qh-sentence">
            {(() => {
              let n = 0;
              return (q.parts ?? []).map((part, i) => {
                if (part !== null) return <span key={i}>{part}</span>;
                const k = n++;
                return (
                  <span key={i} className={`qh-blank${reveal ? ' is-filled' : ''}`}>
                    {reveal ? q.blanks?.[k] : k + 1}
                  </span>
                );
              });
            })()}
          </p>
          {!reveal && (
            <div className="qh-bank">
              {(q.bank ?? []).map((w, i) => (
                <span key={i}>{w}</span>
              ))}
            </div>
          )}
        </>
      )}

      {type === 'match' && (
        <div className="qh-match">
          {(q.left ?? []).map((l, i) => (
            <div key={i} className="qh-match-row">
              <span className="qh-match-left">{reveal ? l : `${i + 1}. ${l}`}</span>
              <span className="qh-match-arrow">{reveal ? '→' : ''}</span>
              <span className={`qh-match-right${reveal ? ' is-correct' : ''}`}>{reveal ? q.right?.[q.key?.[i] ?? 0] : `${String.fromCharCode(65 + i)}. ${q.right?.[i] ?? ''}`}</span>
            </div>
          ))}
        </div>
      )}
      {statLine}
    </>
  );
}
