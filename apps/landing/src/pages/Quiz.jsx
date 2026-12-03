// Đố Kinh Thánh — màn hình người chơi trên điện thoại (/do-vui?pin=123456).
// Nối WebSocket tới phòng (Durable Object ở Worker btnsg-images). Mất sóng / khoá màn hình → tự vào lại bằng mã người chơi
// lưu trong máy, giữ nguyên điểm.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatBibleRef, parseBibleRef } from "@btnsg/shared";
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
  del: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* như trên */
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
  const stopRef = useRef(() => {});

  useEffect(() => {
    if (!session) return undefined;
    let stopped = false;
    let retry = 0;
    let timer;
    let ping;
    stopRef.current = () => (stopped = true);
    const open = () => {
      window.clearTimeout(timer);
      const ws = new WebSocket(`${QUIZ_URL.replace(/^http/, "ws")}/quiz/ws?pin=${session.pin}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setOnline(true);
        setConn((n) => n + 1);
        ws.send(JSON.stringify({ t: "join", pid: session.pid, name: session.name }));
        ping = window.setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 15000); // máy điều khiển báo "mất kết nối" sau 35 giây im lặng
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.t === "state") {
          setState({ ...msg, receivedAt: performance.now() });
          // Đã công bố xếp hạng → thôi giữ kết nối (máy chủ tính giờ theo kết nối đang mở).
          // Đang tổng kết (chưa podium) thì giữ để nhận hạng khi host bấm "Hiện xếp hạng".
          if (msg.phase === "final" && msg.podium) {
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
  // Rời phòng: thôi nối lại rồi báo máy chủ (máy chủ đánh dấu 'left' và đóng kết nối).
  const leave = () => {
    stopRef.current();
    send({ t: "leave" });
  };
  return { state, error, online, conn, send, leave };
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

/** Giây có 1 số lẻ, dấu phẩy: 3,2 giây · 1:05,3 khi quá 1 phút. */
const fmtTime = (ms) => {
  const s = Math.round((ms ?? 0) / 100) / 10;
  if (s < 60) return `${s.toFixed(1).replace(".", ",")} giây`;
  const sec = (s % 60).toFixed(1).replace(".", ",");
  return `${Math.floor(s / 60)}:${sec.padStart(4, "0")}`;
};
// Cách chơi trên điện thoại, theo dạng câu.
const HOW = {
  choice: "Chạm 1 đáp án",
  text: "Gõ đáp án rồi bấm Gửi",
  ref: "Ghi địa chỉ (VD: Giăng 3:16) rồi bấm Gửi",
  blanks: "Kéo hoặc chạm chữ vào ô trống, rồi bấm Gửi",
  match: "Chạm ô trái, rồi chạm ô phải khớp với nó",
};
// Đề dài → chữ nhỏ lại để còn chỗ cho đáp án.
const sizeClass = (text, long = 90, xlong = 170) => ((text?.length ?? 0) > xlong ? " is-xlong" : (text?.length ?? 0) > long ? " is-long" : "");

/** Bám theo vùng nhìn thấy (visualViewport): bàn phím ảo mở thì khung chơi thu lại, ô gõ nằm ngay trên bàn phím. */
function useVisualViewport(ref) {
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!vv || !el) return undefined;
    const sync = () => {
      el.style.setProperty("--qp-vh", `${vv.height}px`);
      el.style.setProperty("--qp-top", `${vv.offsetTop}px`);
      el.classList.toggle("is-kb", window.innerHeight - vv.height > 120);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, [ref]);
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
  const root = useRef(null);
  useVisualViewport(root);

  // Rời phòng / nhập mã khác: giữ mã người chơi → vào lại cùng phòng vẫn giữ điểm.
  const leave = () => {
    setSession(null);
    setParams({}, { replace: true });
  };

  useEffect(() => {
    document.title = "Đố Kinh Thánh — BTNSG";
  }, []);

  return (
    <div className="qp" ref={root}>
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
  const { state, error, online, conn, send, leave } = useRoom(session);
  const remaining = useCountdown(state);
  const [picked, setPicked] = useState(null); // chọn xong hiện ngay, không chờ máy chủ
  const q = state?.q;
  const phase = state?.phase;

  // Câu mới, hoặc vừa nối lại (máy chủ báo câu trả lời thật — chưa nhận thì cho chọn lại).
  useEffect(() => setPicked(null), [q?.index, conn]);
  // Rung nhẹ khi công bố đáp án.
  useEffect(() => {
    if (phase === "reveal" && q?.mine !== null && q?.mine !== undefined) navigator.vibrate?.(q.f === 1 ? 60 : [40, 60, 40]);
  }, [phase, q?.index]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className="qp-center">
        <h2>{ERRORS[error] || "Có lỗi, thử lại."}</h2>
        <button className="qp-btn" type="button" onClick={() => onLeave()}>
          Nhập mã khác
        </button>
      </div>
    );
  }
  if (!state)
    return (
      <div className="qp-center">
        <p className="qp-wait">Đang vào phòng {session.pin}…</p>
      </div>
    );

  const mine = q?.mine ?? picked;
  const submit = (a) => {
    if (send({ t: "answer", q: q.index, a })) setPicked(a);
  };
  const me = state.me;
  const type = q?.type ?? "choice";
  const quit = () => {
    if (!window.confirm("Rời phòng? Muốn chơi tiếp thì vào lại bằng mã phòng này — điểm vẫn được giữ.")) return;
    leave();
    onLeave();
  };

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
        {phase !== "final" && (
          <button className="qp-quit" type="button" onClick={quit}>
            Rời phòng
          </button>
        )}
      </header>

      {phase === "lobby" && (
        <div className="qp-center">
          <p className="qp-kicker">Đã vào phòng {session.pin}</p>
          <h2>Chào {me?.name}!</h2>
          <p className="qp-wait">Nhìn lên màn hình lớn — chờ bắt đầu…</p>
        </div>
      )}

      {phase === "question" && q && (
        <div className={`qp-question is-${type}`}>
          <div className="qp-q-head">
            <div className="qp-q-top">
              <span>
                Câu {q.index + 1}/{state.total}
              </span>
              <span className="qp-time">{Math.ceil(remaining / 1000)}</span>
            </div>
            <div className="qp-timebar">
              <i style={{ transform: `scaleX(${remaining / (q.time * 1000)})` }} />
            </div>
            {q.image && (
              <figure className="qp-figure">
                <img className="qp-image" src={`${QUIZ_URL}/${q.image}`} alt="" />
                <figcaption>Nhìn màn hình lớn để xem hình rõ hơn</figcaption>
              </figure>
            )}
            {type === "ref" ? (
              <>
                <p className="qp-kicker">Câu này ở đâu trong Kinh Thánh?</p>
                <h2 className={`qp-prompt is-verse${sizeClass(q.prompt, 120, 220)}`}>“{q.prompt}”</h2>
              </>
            ) : (
              q.prompt && <h2 className={`qp-prompt${sizeClass(q.prompt)}`}>{q.prompt}</h2>
            )}
            {(mine === null || mine === undefined) && <p className="qp-how">{HOW[type]}</p>}
          </div>
          {mine === null || mine === undefined ? (
            <AnswerInput key={q.index} q={q} disabled={remaining <= 0} onSubmit={submit} />
          ) : (
            <div className="qp-center">
              {type === "choice" ? (
                <div className={`qp-picked opt-${mine}`}>{LETTERS[mine]}</div>
              ) : typeof mine === "string" ? (
                <p className="qp-sent">“{mine}”</p>
              ) : null}
              <p className="qp-wait">Đã gửi — chờ công bố đáp án…</p>
            </div>
          )}
        </div>
      )}

      {phase === "reveal" && q && <Reveal q={q} me={me} />}

      {phase === "round" && (
        <div className="qp-center qp-board">
          <PiTrophy className="qp-trophy" />
          <p className="qp-kicker">Hết {q?.roundTitle ?? "vòng"}</p>
          <Standing state={state} me={me} />
          <p className="qp-wait">Chờ vòng tiếp theo…</p>
        </div>
      )}

      {phase === "final" &&
        (state.podium ? (
          <div className="qp-center qp-board">
            <PiTrophy className="qp-trophy" />
            <p className="qp-kicker">Kết thúc!</p>
            <Standing state={state} me={me} />
            <button className="qp-btn" type="button" onClick={() => onLeave()}>
              Xong
            </button>
          </div>
        ) : (
          <div className="qp-center qp-board">
            <PiTrophy className="qp-trophy" />
            <p className="qp-kicker">Kết thúc!</p>
            <h2 className="qp-look">Nhìn lên màn hình lớn — đang công bố kết quả!</h2>
            <p className="qp-wait">Hạng của bạn sẽ hiện ở đây ngay sau đó…</p>
          </div>
        ))}
    </>
  );
}

/** Hạng của mình + top 5 (xếp theo số câu đúng, rồi tổng thời gian). */
function Standing({ state, me }) {
  return (
    <>
      <h2>
        Hạng {me?.rank ?? "–"}
        <small> / {state.players}</small>
      </h2>
      <p className="qp-mine">
        {me?.correct ?? 0}/{state.total} câu đúng · {fmtTime(me?.time)}
      </p>
      <ol className="qp-top">
        {(state.top ?? []).slice(0, 5).map((p, i) => (
          <li key={`${p.name}-${i}`} className={p.name === me?.name ? "is-me" : ""}>
            <span>{p.name}</span>
            <small>
              {p.correct} câu · {fmtTime(p.time)}
            </small>
          </li>
        ))}
      </ol>
    </>
  );
}

function Reveal({ q, me }) {
  const type = q.type ?? "choice";
  const answered = q.mine !== null && q.mine !== undefined;
  const f = q.f ?? 0;
  const verdict = f === 1 ? "right" : f > 0 ? "partial" : "wrong";
  const parts = type === "blanks" ? q.blanks.length : type === "match" ? q.left.length : 1;
  return (
    <div className={`qp-center qp-reveal is-${verdict}`}>
      <div className="qp-verdict">{verdict === "right" ? <PiCheckBold /> : verdict === "partial" ? <PiCheckBold /> : <PiXBold />}</div>
      <h2>
        {verdict === "right"
          ? "Chính xác!"
          : verdict === "partial"
            ? `Đúng ${Math.round(f * parts)}/${parts} ${type === "match" ? "cặp" : "ô"}`
            : answered
              ? "Chưa đúng rồi"
              : "Hết giờ"}
      </h2>
      {q.gain > 0 && <p className="qp-gain">+{q.gain.toLocaleString("vi-VN")}</p>}
      {answered && q.ms != null && <p className="qp-ms">Bạn trả lời trong {fmtTime(q.ms)}</p>}
      <Solution q={q} />
      {typeof q.mine === "string" && verdict !== "right" && <p className="qp-yours">Bạn ghi: “{q.mine}”</p>}
      {q.scripture && <p className="qp-scripture">{q.scripture}</p>}
      {me?.rank && <p className="qp-wait">Bạn đang hạng {me.rank}</p>}
    </div>
  );
}

/** Đáp án đúng khi công bố, theo dạng câu. */
function Solution({ q }) {
  const type = q.type ?? "choice";
  if (type === "choice")
    return (
      <p>
        Đáp án: <b>{LETTERS[q.correct]}. {q.options[q.correct]}</b>
      </p>
    );
  if (type === "text" || type === "ref")
    return (
      <p>
        Đáp án: <b>{q.answers.join(" · ")}</b>
      </p>
    );
  if (type === "blanks") {
    let n = 0;
    return (
      <p className="qp-solution">
        {q.parts.map((p, i) => {
          if (p !== null) return <span key={i}>{p}</span>;
          const k = n++;
          const ok = Array.isArray(q.mine) && q.bank[q.mine[k]] === q.blanks[k];
          return (
            <b key={i} className={`qp-fill ${ok ? "is-ok" : "is-bad"}`}>
              {q.blanks[k]}
            </b>
          );
        })}
      </p>
    );
  }
  return (
    <ul className="qp-pairs">
      {q.left.map((l, i) => (
        <li key={i} className={Array.isArray(q.mine) && q.mine[i] === q.key[i] ? "is-ok" : "is-bad"}>
          <span>{l}</span> → <b>{q.right[q.key[i]]}</b>
        </li>
      ))}
    </ul>
  );
}

/** Ô trả lời theo dạng câu. onSubmit(a): a = số (trắc nghiệm), chữ (gõ / địa chỉ), mảng chỉ số (kéo chữ, nối cột). */
function AnswerInput({ q, disabled, onSubmit }) {
  const type = q.type ?? "choice";
  if (type === "choice")
    return (
      <div className={`qp-options n${q.options.length}${sizeClass(q.options.reduce((a, b) => (b.length > a.length ? b : a), ""), 28, 44)}`}>
        {q.options.map((opt, i) => (
          <button key={i} type="button" className={`qp-opt opt-${i}`} disabled={disabled} onClick={() => onSubmit(i)}>
            <span className="qp-letter">{LETTERS[i]}</span>
            <span>{opt}</span>
          </button>
        ))}
      </div>
    );
  if (type === "text" || type === "ref") return <TextInput isRef={type === "ref"} disabled={disabled} onSubmit={onSubmit} />;
  if (type === "blanks") return <BlanksInput q={q} disabled={disabled} onSubmit={onSubmit} />;
  return <MatchInput q={q} disabled={disabled} onSubmit={onSubmit} />;
}

function TextInput({ isRef, disabled, onSubmit }) {
  const [value, setValue] = useState("");
  const ref = isRef && value.trim() ? parseBibleRef(value) : null;
  return (
    <form
      className="qp-text"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      <input
        autoFocus
        maxLength={200}
        enterKeyHint="send"
        autoComplete="off"
        autoCapitalize="sentences"
        placeholder={isRef ? "VD: Giăng 3:16" : "Gõ câu trả lời"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {isRef && value.trim() && (
        <p className={`qp-parse ${ref ? "is-ok" : ""}`}>{ref ? `Đã hiểu: ${formatBibleRef(ref)}` : "Chưa hiểu tên sách — ghi như Giăng 3:16 hoặc Gi 3:16"}</p>
      )}
      <button className="qp-btn" type="submit" disabled={disabled || !value.trim()}>
        Gửi
      </button>
    </form>
  );
}

/** Kéo chữ vào ô trống: chạm chữ để điền vào ô đang chọn, hoặc kéo thả vào ô bất kỳ; chạm ô đã điền để gỡ ra. */
function BlanksInput({ q, disabled, onSubmit }) {
  const count = q.parts.filter((p) => p === null).length;
  const [slots, setSlots] = useState(() => Array(count).fill(null));
  const [active, setActive] = useState(0);
  const drag = useRef(null);
  const used = new Set(slots.filter((x) => x !== null));

  const place = (word, slot) => {
    const target = slot ?? (slots[active] === null ? active : slots.indexOf(null));
    if (target < 0 || target >= count) return;
    const next = slots.map((x) => (x === word ? null : x));
    next[target] = word;
    setSlots(next);
    const empty = next.indexOf(null);
    setActive(empty >= 0 ? empty : target);
  };
  const clear = (slot) => {
    if (slots[slot] === null) return setActive(slot);
    setSlots(slots.map((x, i) => (i === slot ? null : x)));
    setActive(slot);
  };

  const onDown = (e, word) => {
    if (disabled) return;
    drag.current = { word, x: e.clientX, y: e.clientY, el: e.currentTarget, moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* trình duyệt cũ: vẫn kéo được trong phạm vi chữ */
    }
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    d.moved = true;
    d.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    d.el.classList.add("is-dragging");
  };
  const onUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    d.el.style.transform = "";
    d.el.classList.remove("is-dragging");
    if (!d.moved) return place(d.word);
    d.el.style.visibility = "hidden";
    const slot = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-slot]");
    d.el.style.visibility = "";
    if (slot) place(d.word, Number(slot.dataset.slot));
  };

  let n = 0;
  return (
    <div className="qp-blanks">
      <p className="qp-sentence">
        {q.parts.map((part, i) => {
          if (part !== null) return <span key={i}>{part}</span>;
          const k = n++;
          return (
            <button
              key={i}
              type="button"
              data-slot={k}
              className={`qp-slot${slots[k] !== null ? " is-filled" : ""}${active === k ? " is-active" : ""}`}
              onClick={() => clear(k)}
            >
              {slots[k] !== null ? q.bank[slots[k]] : k + 1}
            </button>
          );
        })}
      </p>
      <div className="qp-bank">
        {q.bank.map((w, i) => (
          <button
            key={i}
            type="button"
            className={`qp-chip${used.has(i) ? " is-used" : ""}`}
            disabled={disabled || used.has(i)}
            onPointerDown={(e) => onDown(e, i)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={(e) => e.detail === 0 && place(i)} // bàn phím (Enter/Space)
          >
            {w}
          </button>
        ))}
      </div>
      <button className="qp-btn" type="button" disabled={disabled || slots.includes(null)} onClick={() => onSubmit(slots)}>
        Gửi
      </button>
    </div>
  );
}

const PAIR_COLORS = ["#d96236", "#1f5c8a", "#b07a1c", "#2f6846", "#8e44ad", "#c0392b", "#16a085", "#7f8c8d"];

/** Nối 2 cột: chạm 1 ô bên trái rồi chạm ô bên phải tương ứng; cặp đã nối cùng màu, chạm lại để nối khác. */
function MatchInput({ q, disabled, onSubmit }) {
  const [pairs, setPairs] = useState(() => Array(q.left.length).fill(null));
  const [sel, setSel] = useState(0);
  const pick = (k) => {
    const next = pairs.map((x) => (x === k ? null : x));
    next[sel] = k;
    setPairs(next);
    const empty = next.indexOf(null);
    if (empty >= 0) setSel(empty);
  };
  return (
    <div className="qp-match">
      <div className="qp-match-cols">
        <div>
          {q.left.map((l, i) => (
            <button
              key={i}
              type="button"
              className={`qp-match-item${sel === i ? " is-active" : ""}`}
              style={pairs[i] !== null ? { "--pc": PAIR_COLORS[i] } : undefined}
              disabled={disabled}
              onClick={() => setSel(i)}
            >
              <span className="qp-match-dot">{i + 1}</span>
              {l}
            </button>
          ))}
        </div>
        <div>
          {q.right.map((r, k) => {
            const owner = pairs.indexOf(k);
            return (
              <button
                key={k}
                type="button"
                className="qp-match-item is-right"
                style={owner >= 0 ? { "--pc": PAIR_COLORS[owner] } : undefined}
                disabled={disabled}
                onClick={() => pick(k)}
              >
                {owner >= 0 && <span className="qp-match-dot">{owner + 1}</span>}
                {r}
              </button>
            );
          })}
        </div>
      </div>
      <button className="qp-btn" type="button" disabled={disabled || pairs.includes(null)} onClick={() => onSubmit(pairs)}>
        Gửi
      </button>
    </div>
  );
}
