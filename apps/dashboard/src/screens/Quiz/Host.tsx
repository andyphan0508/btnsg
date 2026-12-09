// Bảng điều khiển phòng Đố Kinh Thánh (màn hình laptop của người dẫn): câu đang hỏi + đáp án, thống kê trực tiếp,
// câu tiếp theo, người chơi (đang chơi / mất kết nối / đã rời), kết quả + "Hiện xếp hạng".
// Màn chiếu mở ở cửa sổ riêng trên màn hình thứ 2 (Display.tsx); không có màn hình thứ 2 thì chiếu ngay trong cửa sổ này.
// Nằm ngoài khung dashboard (không sidebar).
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { quizApi } from '../../api/quizApi';
import { useDialog } from '../../components/DialogProvider';
import Stage, { stageView } from './components/Stage';
import { CurrentCard, FinalCard, LobbyCard, NextCard, PlayersPanel, RoundCard, useActivity } from './components/HostPanels';
import { HostActBar, HostBar, HostNoAccess, HostScreenBanners, StageFloatControls } from './components/HostBar';
import { trackFor, useMusicPrefs, useStageMusic } from './music';
import { readHost, useRoom, type RosterRow } from './useRoom';
import './quiz.css';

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

  if (!host || error) return <HostNoAccess error={error} />;

  const ended = Boolean(phase === 'final' && state?.podium);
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
        <StageFloatControls
          primaryButton={primaryButton}
          musicBlocked={music.blocked}
          inGame={inGame}
          onUnlockMusic={music.unlock}
          onEnd={end}
          onFullscreen={toggleFull}
          onExitStage={() => setStageMode(false)}
        />
      </div>
    );
  }

  const displays = state?.displays ?? 0;
  return (
    <div className={`quiz-ctl is-${phase}`}>
      <HostBar
        title={state?.title ?? host.title}
        pin={pin}
        ended={ended}
        online={online}
        displays={displays}
        activeCount={activeCount}
        inGame={inGame}
        canStage={Boolean(state)}
        music={state?.theme?.music ? { prefs: musicPrefs, onChange: setMusicPrefs } : null}
        screen2={screen2}
        onStageMode={() => setStageMode(true)}
        onEnd={end}
        onLeave={leaveEarly}
      />
      <HostScreenBanners screen2={screen2} displays={displays} ended={ended} />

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
            <HostActBar primaryButton={primaryButton} showKey={Boolean(primary && !primary.disabled)} ended={ended} />
          </section>
          <PlayersPanel state={state} secret={secret} feed={feed} onKick={kick} />
        </main>
      )}
    </div>
  );
}

