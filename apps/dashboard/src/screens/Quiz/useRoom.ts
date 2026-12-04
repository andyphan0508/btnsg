// Kết nối phòng Đố Kinh Thánh (bảng điều khiển + màn chiếu) và các kiểu dữ liệu máy chủ gửi về
// (workers/images/src/quiz.js — stateFor). Màn chiếu (view 'display') chỉ nhận dữ liệu công khai.
import { useEffect, useRef, useState } from 'react';
import { quizSocketUrl, type QuestionType, type QuizGame, type QuizTheme } from '../../api/quizApi';

export type Phase = 'lobby' | 'question' | 'reveal' | 'round' | 'final';
export type TopRow = { name: string; score: number; correct: number; time: number };
export type RoomQ = {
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
export type Solution = { correct?: number; answers?: string[]; blanks?: string[]; key?: number[]; scripture?: string };
export type RosterRow = TopRow & {
  pid: string;
  status: 'online' | 'offline' | 'left';
  statusAgo: number;
  lastSeenAgo: number | null;
  online: boolean;
  // Câu hiện tại (đang hỏi / đã công bố):
  answered?: boolean;
  a?: unknown;
  f?: number;
  ms?: number | null;
};
export type UpNext = { index: number; type: QuestionType; prompt: string; image: string; roundTitle: string; newRound: boolean };
export type RoomState = {
  receivedAt: number;
  phase: Phase;
  title: string;
  total: number;
  rounds: number;
  players: number;
  podium?: boolean;
  q?: RoomQ;
  top?: TopRow[];
  answered?: number;
  /** Nhạc & giao diện (đã lọc ở máy chủ) — chỉ màn chiếu và bảng điều khiển nhận. */
  theme?: QuizTheme;
  // Màn chiếu:
  display?: boolean;
  names?: string[];
  online?: number;
  // Bảng điều khiển:
  host?: boolean;
  displays?: number;
  roster?: RosterRow[];
  live?: { answered: number; right: number; partial: number; counts?: number[]; avgMs: number | null };
  peek?: Solution;
  upNext?: UpNext | null;
  results?: { startedAt: number | null; endedAt: number; setId: string; questions: NonNullable<QuizGame['results']['questions']> };
};

const ERRORS: Record<string, string> = {
  'bad-key': 'Máy này không giữ quyền điều khiển phòng (khoá host không đúng).',
  'no-room': 'Phòng không còn (đã quá 12 giờ hoặc bị dọn). Hãy mở phòng mới.',
  closed: 'Phòng đã đóng vì 3 giờ không có hoạt động. Hãy mở phòng mới.',
};

/**
 * Nối WebSocket, tự nối lại khi rớt mạng; ping 25 giây/lần để nhà mạng không cắt kết nối đang rảnh.
 * Giữ kết nối tới khi đã công bố xếp hạng (final && podium) rồi đóng — Durable Object còn kết nối là còn tính giờ.
 */
export function useRoom(pin: string, hostKey: string | undefined, view: 'host' | 'display') {
  const [state, setState] = useState<RoomState | null>(null);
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
        ws.send(JSON.stringify(view === 'display' ? { t: 'host', key: hostKey, view } : { t: 'host', key: hostKey }));
        ping = window.setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.t === 'state') {
          setState({ ...msg, receivedAt: performance.now() });
          if (msg.phase === 'final' && msg.podium) {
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
  }, [pin, hostKey, view]);

  const send = (msg: object): boolean => {
    const ws = wsRef.current;
    if (ws?.readyState !== 1) return false;
    ws.send(JSON.stringify(msg));
    return true;
  };
  return { state, error, online, send };
}

/** Đồng hồ cục bộ (performance.now) đổi mỗi `ms` — dùng cộng thêm thời gian kể từ lúc nhận state. */
export function useNow(ms: number, running = true) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => setNow(performance.now()), ms);
    return () => window.clearInterval(id);
  }, [ms, running]);
  return now;
}

/** Đếm ngược theo remainingMs máy chủ gửi (không dùng giờ máy, tránh lệch đồng hồ). */
export function useCountdown(state: Pick<RoomState, 'phase' | 'q' | 'receivedAt'> | null) {
  const running = state?.phase === 'question';
  const now = useNow(200, running);
  if (!running || !state?.q) return 0;
  return Math.max(0, state.q.remainingMs - Math.max(0, now - state.receivedAt));
}

export const readHost = (pin: string): { hostKey: string; setId: string; title: string } | null => {
  try {
    return JSON.parse(localStorage.getItem(`quiz-host-${pin}`) || 'null');
  } catch {
    return null;
  }
};

/** 65300 → "1:05,3" (phút:giây,phần mười). */
export const fmtTime = (ms: number) => {
  const ds = Math.round(ms / 100);
  return `${Math.floor(ds / 600)}:${String(Math.floor(ds / 10) % 60).padStart(2, '0')},${ds % 10}`;
};
/** 3240 → "3,2 giây". */
export const fmtSec = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} giây`;
export const fmtPin = (pin: string) => pin.replace(/(\d{3})(\d{3})/, '$1 $2');
