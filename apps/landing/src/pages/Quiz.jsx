// Đố Kinh Thánh — màn hình người chơi trên điện thoại (/do-vui?pin=123456).
// Nối WebSocket tới phòng (Durable Object ở Worker btnsg-images). Mất sóng / khoá màn hình → tự vào lại bằng mã người chơi
// lưu trong máy, giữ nguyên điểm.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PiCheckBold, PiTrophy, PiWifiSlash, PiXBold } from "react-icons/pi";
import "./quiz.css";

const QUIZ_URL = (import.meta.env.VITE_QUIZ_URL || "https://btnsg-images.banthanhniensaigon.workers.dev").replace(/\/$/, "");
const LETTERS = ["A", "B", "C", "D"];
const ERRORS = {
  "no-room": "Không tìm thấy phòng — kiểm tra lại mã (phòng có thể đã kết thúc).",
  kicked: "Bạn đã được mời ra khỏi phòng.",
  full: "Phòng đã đủ người.",
  "bad-name": "Nhập tên của bạn.",
  "bad-join": "Không vào được phòng, thử lại.",
  closed: "Phòng đã đóng vì lâu không có hoạt động.",
};

const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k) || "";
    } catch {
      return "";
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* chế độ riêng tư: chỉ nhớ trong phiên */
    }
  },
};
const pidFor = (pin) => {
  let pid = store.get(`quiz-pid-${pin}`);
  if (!pid) {
    pid = crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    store.set(`quiz-pid-${pin}`, pid);
  }
  return pid;
};

/** Kết nối phòng; trả trạng thái mới nhất + hàm gửi. */
function useRoom(session) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [conn, setConn] = useState(0); // tăng mỗi lần nối (lại) thành công
  const wsRef = useRef(null);

  useEffect(() => {
    if (!session) return undefined;
    let stopped = false;
    let retry = 0;
    let timer;
    let ping;
    const open = () => {
      window.clearTimeout(timer);
      const ws = new WebSocket(`${QUIZ_URL.replace(/^http/, "ws")}/quiz/ws?pin=${session.pin}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setOnline(true);
        setConn((n) => n + 1);
        ws.send(JSON.stringify({ t: "join", pid: session.pid, name: session.name }));
        ping = window.setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.t === "state") {
          setState({ ...msg, receivedAt: performance.now() });
          // Đã có kết quả cuối → thôi giữ kết nối (máy chủ tính giờ theo kết nối đang mở).
          if (msg.phase === "final") {
            stopped = true;
            ws.close();
          }
        }
        if (msg.t === "error") {
          stopped = true;
          setError(msg.code);
        }
      };
      ws.onclose = (e) => {
        window.clearInterval(ping);
        if (stopped || e.code === 4000 || e.code === 4005) return; // 4000: đã mở ở tab khác · 4005: phòng đã kết thúc
        setOnline(false);
        timer = window.setTimeout(open, Math.min(5000, 400 * 2 ** retry++));
      };
    };
    // Mở lại điện thoại sau khi khoá màn hình → nối lại ngay, không chờ hẹn giờ.
    const onVisible = () => {
      if (document.visibilityState === "visible" && !stopped && wsRef.current?.readyState > 1) open();
    };
    document.addEventListener("visibilitychange", onVisible);
    open();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearInterval(ping);
      document.removeEventListener("visibilitychange", onVisible);
      wsRef.current?.close();
    };
  }, [session]);

  const send = (msg) => {
    if (wsRef.current?.readyState !== 1) return false;
    wsRef.current.send(JSON.stringify(msg));
    return true;
  };
  return { state, error, online, conn, send };
}

function useCountdown(state) {
  const [now, setNow] = useState(() => performance.now());
  const running = state?.phase === "question";
  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);
  if (!running || !state.q) return 0;
  return Math.max(0, state.q.remainingMs - Math.max(0, now - state.receivedAt));
}

export default function Quiz() {
  const [params, setParams] = useSearchParams();
  const urlPin = (params.get("pin") || "").replace(/\D/g, "").slice(0, 6);
  // Đã từng vào phòng này trên máy này (tải lại trang) → vào thẳng.
  const [session, setSession] = useState(() =>
    urlPin.length === 6 && store.get(`quiz-pid-${urlPin}`) && store.get("quiz-name")
      ? { pin: urlPin, pid: store.get(`quiz-pid-${urlPin}`), name: store.get("quiz-name") }
      : null,
  );

  const leave = () => {
    setSession(null);
    setParams({}, { replace: true });
  };

  useEffect(() => {
    document.title = "Đố Kinh Thánh — BTNSG";
  }, []);

  return (
    <div className="qp">
      {session ? <Game key={`${session.pin}-${session.pid}`} session={session} onLeave={leave} /> : <JoinForm initialPin={urlPin} onJoin={setSession} />}
    </div>
  );
}

function JoinForm({ initialPin, onJoin }) {
  const [pin, setPin] = useState(initialPin);
  const [name, setName] = useState(() => store.get("quiz-name"));
  const [error, setError] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ").slice(0, 24);
    if (pin.length !== 6) return setError("Mã phòng gồm 6 số.");
    if (!cleanName) return setError("Nhập tên của bạn.");
    store.set("quiz-name", cleanName);
    onJoin({ pin, pid: pidFor(pin), name: cleanName });
  };
  return (
    <form className="qp-join" onSubmit={submit}>
      <p className="qp-kicker">Ban Thanh Niên HTTL Sài Gòn</p>
      <h1>Đố Kinh Thánh</h1>
      <label className="qp-field">
        <span>Mã phòng</span>
        <input
          className="qp-pin-input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="123 456"
          value={pin.replace(/(\d{3})(\d)/, "$1 $2")}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          autoFocus={!initialPin}
        />
      </label>
      <label className="qp-field">
        <span>Tên của bạn</span>
        <input maxLength={24} autoComplete="nickname" placeholder="VD: Minh Anh" value={name} onChange={(e) => setName(e.target.value)} autoFocus={Boolean(initialPin)} />
      </label>
      {error && <p className="qp-error">{error}</p>}
      <button className="qp-btn" type="submit">
        Vào phòng
      </button>
    </form>
  );
}

function Game({ session, onLeave }) {
  const { state, error, online, conn, send } = useRoom(session);
  const remaining = useCountdown(state);
  const [picked, setPicked] = useState(null); // chọn xong hiện ngay, không chờ máy chủ
  const q = state?.q;
  const phase = state?.phase;

  // Câu mới, hoặc vừa nối lại (máy chủ báo câu trả lời thật — chưa nhận thì cho chọn lại).
  useEffect(() => setPicked(null), [q?.index, conn]);
  // Rung nhẹ khi công bố đáp án.
  useEffect(() => {
    if (phase === "reveal" && q?.mine !== null && q?.mine !== undefined) navigator.vibrate?.(q.mine === q.correct ? 60 : [40, 60, 40]);
  }, [phase, q?.index]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className="qp-center">
        <h2>{ERRORS[error] || "Có lỗi, thử lại."}</h2>
        <button className="qp-btn" type="button" onClick={onLeave}>
          Nhập mã khác
        </button>
      </div>
    );
  }
  if (!state) return <div className="qp-center qp-wait">Đang vào phòng {session.pin}…</div>;

  const mine = q?.mine ?? picked;
  const me = state.me;

  return (
    <>
      <header className="qp-bar">
        <span className="qp-name">{me?.name ?? session.name}</span>
        {!online && (
          <span className="qp-offline">
            <PiWifiSlash /> Đang nối lại…
          </span>
        )}
        <span className="qp-score">{(me?.score ?? 0).toLocaleString("vi-VN")}</span>
      </header>

      {phase === "lobby" && (
        <div className="qp-center">
          <p className="qp-kicker">Đã vào phòng {session.pin}</p>
          <h2>Chào {me?.name}!</h2>
          <p className="qp-wait">Nhìn lên màn hình — chờ bắt đầu… ({state.players} người)</p>
        </div>
      )}

      {phase === "question" && q && (
        <div className="qp-question">
          <div className="qp-q-top">
            <span>
              Câu {q.index + 1}/{state.total}
            </span>
            <span className="qp-time">{Math.ceil(remaining / 1000)}</span>
          </div>
          <div className="qp-timebar">
            <i style={{ transform: `scaleX(${remaining / (q.time * 1000)})` }} />
          </div>
          <h2 className="qp-prompt">{q.prompt}</h2>
          {mine === null || mine === undefined ? (
            <div className={`qp-options n${q.options.length}`}>
              {q.options.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  className={`qp-opt opt-${i}`}
                  disabled={remaining <= 0}
                  onClick={() => {
                    if (send({ t: "answer", q: q.index, a: i })) setPicked(i);
                  }}
                >
                  <span className="qp-letter">{LETTERS[i]}</span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="qp-center">
              <div className={`qp-picked opt-${mine}`}>{LETTERS[mine]}</div>
              <p className="qp-wait">Đã chọn — chờ công bố đáp án…</p>
            </div>
          )}
        </div>
      )}

      {phase === "reveal" && q && <Reveal q={q} me={me} />}

      {(phase === "round" || phase === "final") && (
        <div className="qp-center qp-board">
          <PiTrophy className="qp-trophy" />
          <p className="qp-kicker">{phase === "final" ? "Kết thúc!" : `Hết ${q?.roundTitle ?? "vòng"}`}</p>
          <h2>
            Hạng {me?.rank ?? "–"}
            <small> / {state.players}</small>
          </h2>
          <p>{(me?.score ?? 0).toLocaleString("vi-VN")} điểm</p>
          <ol className="qp-top">
            {(state.top ?? []).slice(0, 5).map((p, i) => (
              <li key={`${p.name}-${i}`} className={p.name === me?.name ? "is-me" : ""}>
                <span>{p.name}</span>
                <b>{p.score.toLocaleString("vi-VN")}</b>
              </li>
            ))}
          </ol>
          {phase === "final" ? (
            <button className="qp-btn" type="button" onClick={onLeave}>
              Xong
            </button>
          ) : (
            <p className="qp-wait">Chờ vòng tiếp theo…</p>
          )}
        </div>
      )}
    </>
  );
}

function Reveal({ q, me }) {
  const answered = q.mine !== null && q.mine !== undefined;
  const right = answered && q.mine === q.correct;
  return (
    <div className={`qp-center qp-reveal ${right ? "is-right" : "is-wrong"}`}>
      <div className="qp-verdict">{right ? <PiCheckBold /> : <PiXBold />}</div>
      <h2>{right ? "Chính xác!" : answered ? "Chưa đúng rồi" : "Hết giờ"}</h2>
      {right && q.gain > 0 && <p className="qp-gain">+{q.gain.toLocaleString("vi-VN")}</p>}
      <p>
        Đáp án: <b>{LETTERS[q.correct]}. {q.options[q.correct]}</b>
      </p>
      {q.scripture && <p className="qp-scripture">{q.scripture}</p>}
      {me && <p className="qp-wait">Bạn đang hạng {me.rank}</p>}
    </div>
  );
}
