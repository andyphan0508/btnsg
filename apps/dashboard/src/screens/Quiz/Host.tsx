// Bảng điều khiển phòng Đố Kinh Thánh (màn hình laptop của người dẫn): câu đang hỏi + đáp án, thống kê trực tiếp,
// câu tiếp theo, người chơi (đang chơi / mất kết nối / đã rời), kết quả + "Hiện xếp hạng".
// Màn chiếu mở ở cửa sổ riêng trên màn hình thứ 2 (Display.tsx); không có màn hình thứ 2 thì chiếu ngay trong cửa sổ này.
// Nằm ngoài khung dashboard (không sidebar).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import { FiCheck, FiExternalLink, FiEye, FiEyeOff, FiMaximize, FiMonitor, FiSidebar, FiUsers, FiUserX, FiVolume2, FiVolumeX, FiX } from 'react-icons/fi';
import { quizApi, type QuestionType } from '../../api/quizApi';
import { imageUrl } from '../../lib/images';
import { PUBLIC_LANDING_URL } from '../../components/FacebookShareModal';
import { useDialog } from '../../components/DialogProvider';
import Stage, { stageView } from './Stage';
import { trackFor, useMusicPrefs, useStageMusic, type MusicPrefs } from './music';
import { fmtPin, fmtSec, fmtTime, readHost, useCountdown, useNow, useRoom, type RoomState, type RosterRow, type Solution } from './useRoom';
import './quiz.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const TYPE_LABEL: Record<QuestionType, string> = {
  choice: 'Trắc nghiệm',
  text: 'Gõ đáp án',
  ref: 'Ghi địa chỉ',
  blanks: 'Điền ô trống',
  match: 'Nối cột',
};
const WEAK_MS = 45000; // điện thoại ping 15 giây/lần, host nhận trạng thái ≥25 giây/lần → 45 giây im lặng = tín hiệu yếu

type Presence = 'on' | 'weak' | 'off' | 'left';
const PRESENCE_LABEL: Record<Presence, string> = { on: 'Đang chơi', weak: 'Tín hiệu yếu', off: 'Mất kết nối', left: 'Đã rời' };
const presenceOf = (p: RosterRow, age: number): Presence =>
  p.status === 'left' ? 'left' : p.status === 'offline' ? 'off' : p.lastSeenAgo != null && p.lastSeenAgo + age > WEAK_MS ? 'weak' : 'on';
const ago = (ms: number) => (ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} giây` : `${Math.round(ms / 60000)} phút`);

type Filter = 'all' | 'on' | 'off' | 'left';
const FILTERS: [Filter, string][] = [
  ['all', 'Tất cả'],
  ['on', 'Đang chơi'],
  ['off', 'Mất kết nối'],
  ['left', 'Đã rời'],
];
const inFilter = (f: Filter, pr: Presence) => f === 'all' || (f === 'on' ? pr === 'on' : f === 'off' ? pr === 'off' || pr === 'weak' : pr === 'left');

// --- Màn hình thứ 2 (Window Management API, chỉ Chromium) ---
type ScreenInfo = { availLeft: number; availTop: number; availWidth: number; availHeight: number };
type ScreenDetails = { screens: ScreenInfo[]; currentScreen: ScreenInfo };
const win = window as Window & { getScreenDetails?: () => Promise<ScreenDetails> };
const scr = screen as Screen & { isExtended?: boolean } & EventTarget;

/** Phát hiện màn hình thứ 2 và mở cửa sổ màn chiếu đúng lên đó. */
function useSecondScreen(pin: string) {
  const [extended, setExtended] = useState(Boolean(scr.isExtended));
  const [again, setAgain] = useState(false);
  const [hint, setHint] = useState('');
  const details = useRef<ScreenDetails | null>(null);

  useEffect(() => {
    const onChange = () => setExtended(Boolean(scr.isExtended));
    scr.addEventListener?.('change', onChange);
    // Đã cho phép từ lần trước → lấy sẵn danh sách màn hình (không hỏi lại) để bấm 1 lần là mở.
    (async () => {
      try {
        const st = await navigator.permissions.query({ name: 'window-management' as PermissionName });
        if (st.state === 'granted' && win.getScreenDetails) details.current = await win.getScreenDetails();
      } catch {
        /* trình duyệt không có quyền này */
      }
    })();
    return () => scr.removeEventListener?.('change', onChange);
  }, []);

  const url = `${window.location.origin}${import.meta.env.BASE_URL}do-kinh-thanh/phong/${pin}/man-chieu`;
  const name = `quiz-display-${pin}`;
  const open = async () => {
    setHint('');
    if (win.getScreenDetails && (details.current || scr.isExtended)) {
      try {
        // Lần đầu: hỏi quyền (đợi người dùng bấm Cho phép có thể làm mất "lượt bấm" → trình duyệt chặn cửa sổ bật lên).
        const d = details.current ?? (details.current = await win.getScreenDetails());
        const cur = d.currentScreen;
        const other = d.screens.find((s) => s.availLeft !== cur.availLeft || s.availTop !== cur.availTop);
        if (other) {
          const w = window.open(url, name, `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`);
          setAgain(!w); // bị chặn → bấm lần nữa (đã có quyền nên mở ngay, không chờ)
          if (w) setHint('Đã mở màn chiếu trên màn hình thứ 2 — bấm vào màn chiếu (hoặc phím F) để toàn màn hình.');
          return;
        }
      } catch {
        /* từ chối quyền → mở cửa sổ thường */
      }
    }
    const w = window.open(url, name, 'popup,width=1280,height=720');
    setAgain(false);
    setHint(
      w
        ? 'Kéo cửa sổ màn chiếu sang máy chiếu, rồi bấm vào cửa sổ đó (hoặc phím F) để toàn màn hình.'
        : 'Trình duyệt chặn cửa sổ bật lên — hãy cho phép cửa sổ bật lên cho trang này rồi bấm lại.',
    );
  };
  return { extended, again, hint, open, clearHint: () => setHint('') };
}

/** Nhật ký "X mất kết nối / X vào lại / X đã rời" — so trạng thái danh sách người chơi giữa 2 lần cập nhật. */
function useActivity(roster: RosterRow[] | undefined) {
  const prev = useRef<Map<string, { name: string; status: string }> | null>(null);
  const [feed, setFeed] = useState<{ id: number; at: string; text: string; tone: Presence }[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    if (!roster) return;
    const cur = new Map(roster.map((p) => [p.pid, { name: p.name, status: p.status }]));
    const old = prev.current;
    prev.current = cur;
    if (!old) return;
    const events: [string, Presence][] = [];
    for (const [pid, p] of cur) {
      const o = old.get(pid);
      if (!o) events.push([`${p.name} vào phòng`, 'on']);
      else if (o.status !== p.status)
        events.push(p.status === 'left' ? [`${p.name} đã rời phòng`, 'left'] : p.status === 'offline' ? [`${p.name} mất kết nối`, 'off'] : [`${p.name} vào lại`, 'on']);
    }
    for (const [pid, o] of old) if (!cur.has(pid)) events.push([`${o.name} đã bị mời ra`, 'left']);
    if (!events.length) return;
    const at = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setFeed((f) => [...events.map(([text, tone]) => ({ id: ++seq.current, at, text, tone })), ...f].slice(0, 60));
  }, [roster]);
  return feed;
}

export default function QuizHostScreen() {
  const { pin = '' } = useParams();
  const host = useMemo(() => readHost(pin), [pin]);
  const { state, error, online, send } = useRoom(pin, host?.hostKey, 'host');
  const { confirm, notify } = useDialog();
  const navigate = useNavigate();
  const screen2 = useSecondScreen(pin);
  const feed = useActivity(state?.roster);
  const [stageMode, setStageMode] = useState(false);
  const [musicPrefs, setMusicPrefs] = useMusicPrefs(pin);
  const [showAnswer, setShowAnswer] = useState(false);
  const [saved, setSaved] = useState(() => localStorage.getItem(`quiz-saved-${pin}`) === '1');
  const [saveError, setSaveError] = useState('');
  const [saveTry, setSaveTry] = useState(0);

  // Kết thúc → lưu kết quả 1 lần (đánh dấu theo mã phòng để tải lại trang không lưu trùng).
  const results = state?.phase === 'final' ? state.results : undefined;
  const saving = useRef(false);
  useEffect(() => {
    // Mỗi lần ping/nối lại đều có trạng thái mới → chỉ lưu khi chưa lưu và không có lần lưu nào đang chạy.
    if (!results || !state || saved || saving.current) return;
    saving.current = true;
    setSaveError('');
    quizApi
      .saveGame({
        setId: results.setId,
        setTitle: state.title,
        pin,
        startedAt: results.startedAt,
        endedAt: results.endedAt,
        results: {
          leaderboard: (state.roster ?? []).map(({ name, score, correct, time }) => ({ name, score, correct, time })),
          questions: results.questions,
        },
      })
      .then(() => {
        localStorage.setItem(`quiz-saved-${pin}`, '1');
        setSaved(true);
      })
      .catch((e: Error) => {
        setSaveError(e.message);
        notify(`Chưa lưu được kết quả: ${e.message}`, 'error');
      })
      .finally(() => {
        saving.current = false;
      });
  }, [results?.endedAt, saveTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const phase = state?.phase ?? 'lobby';
  useEffect(() => setShowAnswer(false), [state?.q?.index]);
  // Chưa có cửa sổ màn chiếu → màn hình này có thể đang lặp lên máy chiếu: giấu đáp án + đúng/sai tới khi công bố.
  const secret = phase === 'question' && !state?.displays && !showAnswer;
  const activeCount = (state?.roster ?? []).filter((p) => p.status !== 'left').length;

  // Nút chính (cũng là phím cách / →): mỗi bước chỉ gửi 1 lần, tránh bấm đúp nhảy qua 1 câu.
  const step = `${phase}:${state?.q?.index ?? -1}:${state?.podium ?? ''}`;
  const sentFor = useRef('');
  const at = `${phase}:${state?.q?.index ?? -1}`;
  const next = () => fire({ t: 'next', at });
  const fire = (msg: object) => {
    if (sentFor.current === step || !send(msg)) return;
    sentFor.current = step;
    window.setTimeout(() => sentFor.current === step && (sentFor.current = ''), 2500);
  };
  const primary: { label: string; run?: () => void; disabled?: boolean } | null = !state
    ? null
    : phase === 'lobby'
      ? { label: `Bắt đầu (${activeCount} người)`, run: next, disabled: activeCount === 0 }
      : phase === 'question'
        ? { label: 'Công bố đáp án', run: next }
        : phase === 'reveal'
          ? { label: state.upNext === null ? 'Tổng kết' : state.upNext?.newRound ? 'Xem bảng điểm vòng' : 'Câu tiếp theo', run: next }
          : phase === 'round'
            ? { label: 'Vòng tiếp theo', run: next }
            : !state.podium
              ? { label: 'Hiện xếp hạng', run: () => fire({ t: 'podium' }) }
              : null;
  const primaryRef = useRef(primary);
  primaryRef.current = primary;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.key !== ' ' && e.key !== 'ArrowRight')) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('[role="dialog"]')) return;
      if (t.closest('.qc-primary')) return; // nút chính đang được chọn: trình duyệt tự bấm
      e.preventDefault();
      const p = primaryRef.current;
      if (p?.run && !p.disabled) p.run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const end = async () => {
    if (await confirm({ title: 'Kết thúc trò chơi?', message: 'Trò chơi dừng ngay; bấm “Hiện xếp hạng” để công bố bục vinh quang.', confirmLabel: 'Kết thúc', danger: true }))
      send({ t: 'end' });
  };
  const kick = async (p: RosterRow) => {
    if (await confirm({ title: `Mời "${p.name}" ra khỏi phòng?`, message: 'Người này sẽ không vào lại được phòng này.', confirmLabel: 'Mời ra', danger: true })) {
      send({ t: 'kick', pid: p.pid });
    }
  };
  // Thoát khi chưa công bố xếp hạng → điện thoại + màn chiếu kẹt ở "Đang tổng kết" → hỏi rồi công bố luôn.
  const leaveEarly = async (e: MouseEvent) => {
    if (phase !== 'final' || state?.podium) return;
    e.preventDefault();
    if (!(await confirm({ title: 'Chưa công bố xếp hạng', message: 'Thoát bây giờ sẽ công bố xếp hạng cho mọi người rồi rời phòng.', confirmLabel: 'Công bố & thoát' }))) return;
    send({ t: 'podium' });
    window.setTimeout(() => navigate('/do-kinh-thanh'), 300);
  };
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  // Nhạc phát ở cửa sổ đang chiếu cho cả phòng: màn chiếu riêng, hoặc chính cửa sổ này khi "Chiếu trên máy này".
  const music = useStageMusic(
    state ? trackFor(state.theme, state.phase, state.phase === 'final' && Boolean(state.podium)) : undefined,
    state?.theme,
    musicPrefs,
    stageMode,
  );

  if (!host || error) {
    return (
      <div className="quiz-ctl qc-center">
        <h1>{error || 'Máy này không mở phòng này'}</h1>
        <p>Phòng chỉ điều khiển được trên máy đã bấm “Bắt đầu chơi”.</p>
        <Link className="qc-btn" to="/do-kinh-thanh">
          Về danh sách bộ đề
        </Link>
      </div>
    );
  }

  const ended = phase === 'final' && state?.podium;
  const inGame = phase !== 'lobby' && phase !== 'final';
  const primaryButton = primary && (
    <button type="button" className="qc-primary" disabled={primary.disabled} onClick={primary.run}>
      {primary.label}
    </button>
  );

  // Chế độ 1 màn hình: cửa sổ này thành màn chiếu, kèm thanh điều khiển nhỏ.
  if (stageMode && state) {
    return (
      <div className="qs-screen">
        <Stage view={stageView(state)} pin={pin} />
        <div className="qc-float">
          {music.blocked && (
            <button type="button" className="qc-icon" onClick={music.unlock} title="Bật nhạc">
              <FiVolume2 />
            </button>
          )}
          {primaryButton}
          {inGame && (
            <button type="button" className="qc-icon" onClick={end} title="Kết thúc">
              <FiX />
            </button>
          )}
          <button type="button" className="qc-icon" onClick={toggleFull} title="Toàn màn hình">
            <FiMaximize />
          </button>
          <button type="button" className="qc-icon" onClick={() => setStageMode(false)} title="Về bảng điều khiển">
            <FiSidebar />
          </button>
        </div>
      </div>
    );
  }

  const displays = state?.displays ?? 0;
  return (
    <div className={`quiz-ctl is-${phase}`}>
      <header className="qc-bar">
        <div className="qc-title">
          <b>{state?.title ?? host.title}</b>
          <span>
            Mã phòng <b>{fmtPin(pin)}</b>
          </span>
        </div>
        {!ended && <span className={`qc-dot${online ? ' is-on' : ''}`} title={online ? 'Đã kết nối' : 'Đang nối lại…'} />}
        {!ended && (
          <span className={`qc-pill${displays ? ' is-ok' : ''}`}>
            <FiMonitor /> Màn chiếu: {displays ? 'đã kết nối' : 'chưa mở'}
          </span>
        )}
        <span className="qc-pill">
          <FiUsers /> {activeCount}
        </span>
        {state?.theme?.music && !ended && <MusicControl prefs={musicPrefs} onChange={setMusicPrefs} />}
        <span className="qc-spacer" />
        {!ended && (
          <>
            <button type="button" className={`qc-btn${screen2.again ? ' is-hot' : ' is-ghost'}`} onClick={screen2.open}>
              <FiExternalLink /> {screen2.again ? 'Bấm lần nữa để mở màn chiếu' : displays ? 'Mở lại màn chiếu' : 'Mở màn chiếu'}
            </button>
            <button type="button" className="qc-btn is-ghost" onClick={() => setStageMode(true)} disabled={!state} title="Không có màn hình thứ 2 (máy chiếu đang lặp lại màn hình này)">
              <FiMaximize /> Chiếu trên máy này
            </button>
          </>
        )}
        {inGame ? (
          <button type="button" className="qc-btn is-danger" onClick={end}>
            Kết thúc
          </button>
        ) : (
          <Link className="qc-btn is-ghost" to="/do-kinh-thanh" onClick={leaveEarly}>
            Thoát
          </Link>
        )}
      </header>

      {screen2.extended && !displays && !screen2.hint && !ended && (
        <div className="qc-banner">
          <FiMonitor /> Đã phát hiện màn hình thứ 2 (máy chiếu). Mở màn chiếu để mọi người thấy câu hỏi — màn hình này giữ bảng điều khiển.
          <button type="button" className="qc-btn is-hot" onClick={screen2.open}>
            {screen2.again ? 'Bấm lần nữa để mở' : 'Mở màn chiếu'}
          </button>
        </div>
      )}
      {screen2.hint && (
        <div className="qc-banner is-soft">
          {screen2.hint}
          <button type="button" className="qc-icon" onClick={screen2.clearHint} aria-label="Đóng">
            <FiX />
          </button>
        </div>
      )}

      {!state ? (
        <div className="qc-center">Đang kết nối phòng…</div>
      ) : (
        <main className="qc-main">
          <section className="qc-left">
            {phase === 'lobby' && <LobbyCard pin={pin} />}
            {(phase === 'question' || phase === 'reveal') && <CurrentCard state={state} secret={secret} onShow={setShowAnswer} />}
            {phase === 'round' && <RoundCard state={state} />}
            {phase === 'final' && (
              <FinalCard state={state} saved={saved} saveError={saveError} onRetry={() => setSaveTry((n) => n + 1)} />
            )}
            {phase !== 'final' && state.upNext !== undefined && <NextCard state={state} />}
            <div className="qc-actbar">
              {primaryButton}
              {primary && !primary.disabled && <span className="qc-kbd">Phím cách / →</span>}
              {ended && (
                <>
                  <Link className="qc-primary" to="/do-kinh-thanh">
                    Về danh sách
                  </Link>
                  <span className="qc-note">Màn chiếu đang hiện bục vinh quang.</span>
                </>
              )}
            </div>
          </section>
          <PlayersPanel state={state} secret={secret} feed={feed} onKick={kick} />
        </main>
      )}
    </div>
  );
}

/** Tắt tiếng / âm lượng nhạc nền — áp cho màn chiếu đang mở (cùng trình duyệt). */
function MusicControl({ prefs, onChange }: { prefs: MusicPrefs; onChange: (p: MusicPrefs) => void }) {
  return (
    <span className="qc-pill qc-music">
      <button
        type="button"
        className="qc-link"
        onClick={() => onChange({ ...prefs, muted: !prefs.muted })}
        aria-label={prefs.muted ? 'Bật nhạc' : 'Tắt nhạc'}
        title={prefs.muted ? 'Bật nhạc' : 'Tắt nhạc'}
      >
        {prefs.muted ? <FiVolumeX /> : <FiVolume2 />}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={prefs.volume}
        disabled={prefs.muted}
        aria-label="Âm lượng nhạc"
        onChange={(e) => onChange({ ...prefs, volume: Number(e.target.value) })}
      />
    </span>
  );
}

function LobbyCard({ pin }: { pin: string }) {
  const url = `${PUBLIC_LANDING_URL}/do-vui?pin=${pin}`;
  const qrSvg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }, [url]);
  return (
    <div className="qc-card qc-lobby">
      <div className="qc-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <div>
        <p className="qc-label">Mời mọi người vào bằng điện thoại</p>
        <p className="qc-url">{url.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</p>
        <p className="qc-label">Mã phòng</p>
        <p className="qc-pin">{fmtPin(pin)}</p>
        <p className="qc-note">Màn chiếu đang hiện mã QR + mã phòng và tên người đã vào. Đủ người thì bấm “Bắt đầu”.</p>
      </div>
    </div>
  );
}

/** Câu đang hỏi / vừa công bố: giờ, đề, đáp án (ẩn khi chưa mở màn chiếu), thống kê trực tiếp. */
function CurrentCard({ state, secret, onShow }: { state: RoomState; secret: boolean; onShow: (show: boolean) => void }) {
  const q = state.q!;
  const type = q.type ?? 'choice';
  const asking = state.phase === 'question';
  const remaining = useCountdown(state);
  const sol: Solution | undefined = asking ? state.peek : q;
  const live = state.live;
  const answered = live?.answered ?? state.answered ?? 0;
  // Mẫu số: ai còn trong phòng + ai đã trả lời rồi mới rớt mạng / rời.
  const online = (state.roster ?? []).filter((p) => p.online || p.answered).length;
  const counts = live?.counts ?? q.counts ?? [];
  const maxCount = Math.max(1, ...counts);
  const right = live?.right ?? 0;
  const partial = live?.partial ?? 0;

  return (
    <div className="qc-card qc-current">
      <div className="qc-q-top">
        <span className="qc-tag">
          {state.rounds > 1 && `${q.roundTitle} · `}Câu {q.index + 1}/{state.total}
        </span>
        <span className="qc-tag is-soft">{TYPE_LABEL[type]}</span>
        {q.points === 0 && <span className="qc-tag is-soft">Không tính điểm</span>}
        {q.points > 1000 && <span className="qc-tag is-gold">Điểm gấp đôi</span>}
        <span className="qc-spacer" />
        {asking ? (
          <span className="qc-timer">
            <b>{Math.ceil(remaining / 1000)}</b> giây
            <i style={{ '--p': remaining / (q.time * 1000) } as CSSProperties} />
          </span>
        ) : (
          <span className="qc-tag is-ok">
            <FiCheck /> Đã công bố
          </span>
        )}
      </div>

      <div className="qc-q-body">
        {q.image && <img className="qc-thumb" src={imageUrl(q.image)} alt="" />}
        <h2 className="qc-prompt">{type === 'ref' ? `“${q.prompt}”` : q.prompt}</h2>
      </div>

      {secret ? (
        <button type="button" className="qc-reveal-btn" onClick={() => onShow(true)}>
          <FiEye /> Hiện đáp án
          <small>Đang ẩn vì chưa mở màn chiếu — màn hình này có thể đang chiếu lên cho mọi người.</small>
        </button>
      ) : (
        <div className="qc-solution">
          {asking && !state.displays && (
            <button type="button" className="qc-link" onClick={() => onShow(false)}>
              <FiEyeOff /> Ẩn đáp án
            </button>
          )}
          {type === 'choice' && (
            <div className="qc-opts">
              {(q.options ?? []).map((opt, i) => (
                <div key={i} className={`qc-opt opt-${i}${sol?.correct === i ? ' is-correct' : ''}`}>
                  <span className="qc-letter">{LETTERS[i]}</span>
                  <span className="qc-opt-text">{opt}</span>
                  <span className="qc-opt-n">{counts[i] ?? 0}</span>
                  <i style={{ width: `${((counts[i] ?? 0) / maxCount) * 100}%` }} />
                  {sol?.correct === i && <FiCheck className="qc-opt-ok" />}
                </div>
              ))}
            </div>
          )}
          {(type === 'text' || type === 'ref') && (
            <p className="qc-answer">
              Đáp án: <b>{sol?.answers?.[0]}</b>
              {(sol?.answers?.length ?? 0) > 1 && <small> · cũng đúng: {sol!.answers!.slice(1).join(' · ')}</small>}
            </p>
          )}
          {type === 'blanks' && (
            <p className="qc-answer">
              {(() => {
                let n = 0;
                return (q.parts ?? []).map((part, i) => (part !== null ? <span key={i}>{part}</span> : <b key={i} className="qc-fill">{sol?.blanks?.[n++]}</b>));
              })()}
            </p>
          )}
          {type === 'match' && (
            <ul className="qc-pairs">
              {(q.left ?? []).map((l, i) => (
                <li key={i}>
                  {l} <span>→</span> <b>{q.right?.[sol?.key?.[i] ?? -1] ?? '?'}</b>
                </li>
              ))}
            </ul>
          )}
          {sol?.scripture && <p className="qc-scripture">{sol.scripture}</p>}
        </div>
      )}

      <div className="qc-stats">
        <div className="qc-stat">
          <span>Đã trả lời</span>
          <b>
            {answered}/{Math.max(online, answered)}
          </b>
          <i style={{ '--p': answered / Math.max(1, online, answered) } as CSSProperties} />
        </div>
        {!secret && (
          <>
            <div className="qc-stat is-ok">
              <span>Đúng</span>
              <b>{right}</b>
            </div>
            {type !== 'choice' && type !== 'text' && type !== 'ref' && (
              <div className="qc-stat is-warn">
                <span>Một phần</span>
                <b>{partial}</b>
              </div>
            )}
            <div className="qc-stat is-bad">
              <span>Sai</span>
              <b>{Math.max(0, answered - right - partial)}</b>
            </div>
          </>
        )}
        <div className="qc-stat">
          <span>Thời gian TB</span>
          <b>{live?.avgMs != null ? fmtSec(live.avgMs) : '—'}</b>
        </div>
      </div>
    </div>
  );
}

function NextCard({ state }: { state: RoomState }) {
  const n = state.upNext;
  return (
    <div className="qc-card qc-next">
      <p className="qc-label">{state.phase === 'lobby' ? 'Câu đầu tiên' : 'Câu tiếp theo'}</p>
      {n ? (
        <div className="qc-next-body">
          {n.image && <img className="qc-thumb is-small" src={imageUrl(n.image)} alt="" />}
          <div>
            <p className="qc-next-meta">
              {n.newRound && state.phase !== 'lobby' && <span className="qc-tag is-gold">Vòng mới</span>}
              {state.rounds > 1 && `${n.roundTitle} · `}Câu {n.index + 1}/{state.total} · {TYPE_LABEL[n.type]}
            </p>
            <p className="qc-next-prompt">{n.prompt}</p>
          </div>
        </div>
      ) : (
        <p className="qc-note">{state.phase === 'reveal' ? 'Đây là câu cuối — bấm “Tổng kết” để kết thúc và xem kết quả.' : 'Đây là câu cuối.'}</p>
      )}
    </div>
  );
}

function RoundCard({ state }: { state: RoomState }) {
  return (
    <div className="qc-card">
      <p className="qc-label">Màn chiếu đang hiện bảng điểm sau {state.q?.roundTitle ?? 'vòng'} (top 5)</p>
      <RankTable rows={(state.roster ?? []).slice(0, 5)} total={state.total} />
    </div>
  );
}

function FinalCard({ state, saved, saveError, onRetry }: { state: RoomState; saved: boolean; saveError: string; onRetry: () => void }) {
  return (
    <div className="qc-card qc-final">
      <div className="qc-final-head">
        <div>
          <p className="qc-label">Kết quả chung cuộc · {state.podium ? 'đã công bố trên màn chiếu' : 'màn chiếu đang hiện “Đang tổng kết…”'}</p>
          <p className={`qc-save${saved ? ' is-ok' : saveError ? ' is-bad' : ''}`}>
            {saved ? 'Đã lưu kết quả vào dashboard.' : saveError ? `Chưa lưu được kết quả: ${saveError}` : 'Đang lưu kết quả…'}
            {saveError && !saved && (
              <button type="button" className="qc-link" onClick={onRetry}>
                Lưu lại
              </button>
            )}
          </p>
        </div>
      </div>
      <RankTable rows={state.roster ?? []} total={state.total} />
    </div>
  );
}

function RankTable({ rows, total }: { rows: RosterRow[]; total: number }) {
  return (
    <div className="qc-table-wrap">
      <table className="qc-table">
        <thead>
          <tr>
            <th>Hạng</th>
            <th>Tên</th>
            <th>Câu đúng</th>
            <th>Thời gian</th>
            <th>Điểm</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={p.pid} className={i < 3 ? `is-top is-top-${i + 1}` : ''}>
              <td>{i + 1}</td>
              <td>
                {p.name}
                {p.status === 'left' && <small> · đã rời</small>}
              </td>
              <td>
                {p.correct}/{total}
              </td>
              <td>{fmtTime(p.time)}</td>
              <td>{p.score.toLocaleString('vi-VN')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="qc-note">Chưa có người chơi.</p>}
    </div>
  );
}

function PlayersPanel({ state, secret, feed, onKick }: { state: RoomState; secret: boolean; feed: ReturnType<typeof useActivity>; onKick: (p: RosterRow) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const now = useNow(1000);
  const age = Math.max(0, now - state.receivedAt);
  const roster = state.roster ?? [];
  const rows = roster.map((p) => ({ p, pr: presenceOf(p, age) }));
  const count = (f: Filter) => rows.filter((r) => inFilter(f, r.pr)).length;
  const withQ = state.phase === 'question' || state.phase === 'reveal';
  const ranked = state.phase !== 'lobby';

  const answerCell = (p: RosterRow) => {
    if (!withQ) return ranked ? <span className="qc-ans">{p.correct} đúng · {fmtTime(p.time)}</span> : null;
    if (!p.answered) return <span className="qc-ans is-none">{state.phase === 'question' ? 'Chưa trả lời' : 'Không trả lời'}</span>;
    const f = p.f ?? 0;
    const [tone, label] = secret ? ['done', 'Đã trả lời'] : f === 1 ? ['ok', 'Đúng'] : f > 0 ? ['part', 'Một phần'] : ['bad', 'Sai'];
    return (
      <span className={`qc-ans is-${tone}`}>
        {label}
        {p.ms != null && <small>{fmtSec(p.ms)}</small>}
      </span>
    );
  };

  return (
    <aside className="qc-side">
      <div className="qc-card qc-players">
        <div className="qc-filters">
          {FILTERS.map(([f, label]) => (
            <button key={f} type="button" className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
              {label} <b>{count(f)}</b>
            </button>
          ))}
        </div>
        <ul className="qc-plist">
          {rows
            .filter((r) => inFilter(filter, r.pr))
            .map(({ p, pr }) => (
              <li key={p.pid} className={`qc-p is-${pr}`}>
                {ranked && <span className="qc-p-rank">{roster.indexOf(p) + 1}</span>}
                <div className="qc-p-main">
                  <b>{p.name}</b>
                  <small>
                    <i className="qc-p-dot" />
                    {PRESENCE_LABEL[pr]}
                    {(pr === 'off' || pr === 'left') && ` · ${ago(p.statusAgo + age)} trước`}
                    {pr === 'weak' && p.lastSeenAgo != null && ` · im ${ago(p.lastSeenAgo + age)}`}
                  </small>
                </div>
                {answerCell(p)}
                <button type="button" className="qc-kick" onClick={() => onKick(p)} title="Mời ra khỏi phòng" aria-label={`Mời ${p.name} ra`}>
                  <FiUserX />
                </button>
              </li>
            ))}
          {roster.length === 0 && <li className="qc-note">Chưa có ai vào phòng.</li>}
        </ul>
      </div>
      <div className="qc-card qc-feed">
        <p className="qc-label">Hoạt động</p>
        <ul>
          {feed.map((e) => (
            <li key={e.id} className={`is-${e.tone}`}>
              <time>{e.at}</time> {e.text}
            </li>
          ))}
          {feed.length === 0 && <li className="qc-note">Ai mất kết nối, vào lại hay rời phòng sẽ hiện ở đây.</li>}
        </ul>
      </div>
    </aside>
  );
}
