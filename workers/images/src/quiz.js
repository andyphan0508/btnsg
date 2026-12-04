// Đố Kinh Thánh trực tiếp: mỗi phòng (mã PIN 6 số) là một Durable Object QuizRoom.
// Bảng điều khiển (host, dashboard), màn chiếu (display, cửa sổ thứ 2 của dashboard) và người chơi (landing /do-vui)
// nối WebSocket tới đây; máy chủ giữ giờ, đo thời gian trả lời và tính điểm.
// Màn chiếu chỉ nhận dữ liệu công khai (đáp án chỉ khi đã công bố); bảng điều khiển là màn riêng nên thấy cả đáp án
// đang hỏi (peek), thống kê trực tiếp (live), câu tiếp theo (upNext) và tình trạng từng người.
// Xếp hạng: số câu đúng ↓ → tổng thời gian ↑ (câu không trả lời tính đủ thời gian câu) → điểm tốc độ ↓ → tên.
//
// Tin nhắn từ trình duyệt:
//   người chơi: { t: 'join', pid, name } | { t: 'answer', q, a } | { t: 'leave' } (bấm "Rời phòng") | { t: 'ping' }
//   bảng điều khiển: { t: 'host', key } · màn chiếu: { t: 'host', key, view: 'display' } (cùng host key)
//   chỉ host: { t: 'next' } (bắt đầu / công bố sớm / câu tiếp) | { t: 'end' } | { t: 'kick', pid }
//             | { t: 'podium' } (đã tổng kết → công bố bục vinh quang trên màn chiếu)
// Máy chủ gửi: { t: 'state', ... } (ảnh chụp trạng thái riêng cho từng vai) | { t: 'error', code } | { t: 'pong' }
//   (host ping thì nhận thêm 1 state để các mốc thời gian statusAgo / lastSeenAgo không bị cũ).
// Kết thúc: phase 'final' + podium=false (đang tổng kết, chưa lộ hạng) → host gửi podium → podium=true;
// trình duyệt tự đóng kết nối khi final && podium. 15 phút sau khi kết thúc máy chủ tự bật podium rồi đóng hết.

import { answerKey, formatBibleRef, parseBibleRef, parseBlanks, refMatches, textMatches } from '../../../packages/shared/src/quizAnswers.ts';

const GRACE_MS = 600; // bù độ trễ mạng 4G
const ROOM_TTL_MS = 12 * 3600 * 1000; // phòng chưa kết thúc quá 12 giờ coi như bỏ
const IDLE_DELETE_MS = 24 * 3600 * 1000; // dọn dữ liệu phòng sau 1 ngày không hoạt động
// Còn kết nối mở là Durable Object còn tính giờ chạy (gói Free: 13.000 GB-s/ngày ≈ 29 giờ) → đóng kết nối
// 15 phút sau khi kết thúc, hoặc khi phòng bỏ dở 3 giờ không có gì thay đổi.
const FINAL_CLOSE_MS = 15 * 60 * 1000;
const IDLE_CLOSE_MS = 3 * 3600 * 1000;
const MAX_NAME = 24;
const MAX_PLAYERS = 300;
const TOP_N = 10;

const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

const TYPES = new Set(['choice', 'text', 'ref', 'blanks', 'match']);
const IMAGE_RE = /^site\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$/;
const AUDIO_RE = /^audio\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a|ogg|opus)$/;
const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/**
 * Nhạc & giao diện màn chiếu từ dashboard → chỉ giữ giá trị hợp lệ (màu #rrggbb, key kho ảnh/nhạc đúng mẫu).
 * Không có gì dùng được → null (màn chiếu giao diện gốc).
 */
export function sanitizeTheme(t) {
  if (!t || typeof t !== 'object') return null;
  const out = {};
  if (typeof t.accent === 'string' && /^#[0-9a-f]{6}$/i.test(t.accent)) out.accent = t.accent.toLowerCase();
  if (typeof t.background === 'string' && IMAGE_RE.test(t.background)) {
    out.background = t.background;
    out.dim = clampNum(t.dim, 0, 0.9, 0.55);
  }
  const music = {};
  for (const k of ['lobby', 'question', 'podium']) if (typeof t.music?.[k] === 'string' && AUDIO_RE.test(t.music[k])) music[k] = t.music[k];
  if (Object.keys(music).length) out.music = { ...music, volume: clampNum(t.music.volume, 0, 1, 0.6) };
  const r = t.results;
  if (r && typeof r === 'object') {
    out.results = {
      title: cleanText(r.title, 100),
      showTime: r.showTime !== false,
      showScore: Boolean(r.showScore),
      listCount: clampInt(r.listCount, 3, 10, 8),
    };
  }
  return Object.keys(out).length ? out : null;
}

const list = (v, max, len) => (Array.isArray(v) ? v : []).map((x) => cleanText(x, len)).filter(Boolean).slice(0, max);

/** Xáo trộn (Fisher–Yates, số ngẫu nhiên mật mã). */
const shuffle = (items) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Một câu từ dashboard → dạng máy chủ dùng; câu thiếu dữ liệu → null (bỏ qua).
 *   choice: options + correct · text: answers (các cách ghi được chấp nhận) · ref: answers (địa chỉ Kinh Thánh)
 *   blanks: sentence có [ô trống] + distractors → parts, blanks, bank (đã xáo) · match: pairs → left, right (đã xáo), key
 */
export function normalizeQuestion(q, r) {
  const type = TYPES.has(q?.type) ? q.type : 'choice';
  const base = {
    r,
    type,
    prompt: cleanText(q?.prompt, 500),
    image: IMAGE_RE.test(q?.image) ? q.image : '',
    time: clampInt(q?.time, 5, 180, 20),
    points: clampInt(q?.points, 0, 5000, 1000),
    scripture: cleanText(q?.scripture, 200),
  };
  if (type === 'choice') {
    const options = list(q.options, 4, 200);
    const correct = Number(q.correct);
    if (!base.prompt || options.length < 2 || !Number.isInteger(correct) || correct < 0 || correct >= options.length) return null;
    return { ...base, options, correct };
  }
  if (type === 'text' || type === 'ref') {
    let answers = list(q.answers, 20, 200);
    if (type === 'ref') answers = answers.map(parseBibleRef).filter(Boolean).map(formatBibleRef);
    if (!base.prompt || !answers.some((a) => answerKey(a))) return null;
    return { ...base, answers };
  }
  if (type === 'blanks') {
    const { parts, blanks } = parseBlanks(cleanText(q.sentence, 1000));
    if (!blanks.length || blanks.length > 12) return null;
    const bank = shuffle([...blanks.map((b) => cleanText(b, 100)), ...list(q.distractors, 12, 100)]);
    return { ...base, prompt: base.prompt || 'Kéo chữ vào ô trống', parts, blanks, bank };
  }
  const pairs = (Array.isArray(q.pairs) ? q.pairs : [])
    .map((p) => ({ left: cleanText(p?.left, 200), right: cleanText(p?.right, 200) }))
    .filter((p) => p.left && p.right)
    .slice(0, 8);
  if (pairs.length < 2) return null;
  const order = shuffle(pairs.map((_, i) => i)); // order[k] = cặp nằm ở ô phải thứ k
  return {
    ...base,
    prompt: base.prompt || 'Nối hai cột cho đúng',
    left: pairs.map((p) => p.left),
    right: order.map((i) => pairs[i].right),
    key: pairs.map((_, i) => order.indexOf(i)),
  };
}

/** Chuẩn hoá đề từ dashboard thành danh sách câu phẳng (mỗi câu nhớ thuộc vòng nào). */
export function flattenRounds(rounds) {
  const questions = [];
  const roundTitles = [];
  for (const round of Array.isArray(rounds) ? rounds.slice(0, 20) : []) {
    const r = roundTitles.length;
    let added = 0;
    for (const raw of Array.isArray(round?.questions) ? round.questions.slice(0, 100) : []) {
      const q = normalizeQuestion(raw, r);
      if (!q) continue;
      questions.push(q);
      added++;
    }
    if (added) roundTitles.push(cleanText(round.title, 100) || `Vòng ${r + 1}`);
  }
  return { questions, roundTitles };
}

/** Mảng chỉ số hợp lệ: đúng độ dài, mỗi số trong [0, max), không trùng. */
const indexList = (a, length, max) =>
  Array.isArray(a) && a.length === length && new Set(a).size === length && a.every((x) => Number.isInteger(x) && x >= 0 && x < max);

/**
 * Chấm 1 câu trả lời → { a (đã làm sạch), f (tỉ lệ đúng 0..1) }; sai định dạng → null.
 * Kéo chữ / nối cột tính điểm theo phần đúng.
 */
export function grade(q, a) {
  if (q.type === 'choice') {
    return Number.isInteger(a) && a >= 0 && a < q.options.length ? { a, f: a === q.correct ? 1 : 0 } : null;
  }
  if (q.type === 'text' || q.type === 'ref') {
    if (typeof a !== 'string' || !a.trim() || a.length > 200) return null;
    const ok = q.type === 'text' ? textMatches(a, q.answers) : refMatches(a, q.answers);
    return { a: a.trim(), f: ok ? 1 : 0 };
  }
  if (q.type === 'blanks') {
    if (!indexList(a, q.blanks.length, q.bank.length)) return null;
    const right = a.filter((k, i) => answerKey(q.bank[k]) === answerKey(q.blanks[i])).length;
    return { a, f: right / q.blanks.length };
  }
  if (!indexList(a, q.left.length, q.right.length)) return null;
  return { a, f: a.filter((k, i) => k === q.key[i]).length / q.left.length };
}

/** Đáp án viết thành chữ (lưu kết quả, xem lại). */
export function answerSummary(q) {
  if (q.type === 'choice') return q.options[q.correct];
  if (q.type === 'text' || q.type === 'ref') return q.answers.join(' / ');
  if (q.type === 'blanks') {
    let i = 0;
    return q.parts.map((p) => (p === null ? q.blanks[i++] : p)).join('');
  }
  return q.left.map((l, i) => `${l} → ${q.right[q.key[i]]}`).join('; ');
}

/** Điểm một câu: trả lời đúng ngay = 100% điểm, sát giờ = 50%. */
export const scoreFor = (points, remainingMs, durationMs) =>
  Math.round(points * (0.5 + 0.5 * Math.min(1, Math.max(0, remainingMs / durationMs))));

export class QuizRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sockets = new Map(); // WebSocket -> { role: 'host' | 'display' | 'player' | null, pid }
    this.lastSeen = new Map(); // pid -> lúc nhận tin nhắn gần nhất (chỉ trong bộ nhớ)
    this.s = null;
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get('s')) || null;
    });
  }

  live() {
    const s = this.s;
    return Boolean(s) && (s.phase === 'final' || Date.now() - s.createdAt < ROOM_TTL_MS);
  }

  /** touch=false: ghi mà không tính là "có hoạt động" (vào/ra mạng không giữ phòng bỏ dở sống mãi). */
  async save(touch = true) {
    if (touch) this.s.updatedAt = Date.now();
    await this.ctx.storage.put('s', this.s);
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/init' && request.method === 'POST') return this.init(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });

    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    if (!this.live()) {
      server.send(JSON.stringify({ t: 'error', code: 'no-room' }));
      server.close(4004, 'no-room');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.sockets.set(server, { role: null, pid: null });
    server.addEventListener('message', (e) => this.onMessage(server, e.data).catch(() => {}));
    const drop = () => this.onClose(server);
    server.addEventListener('close', drop);
    server.addEventListener('error', drop);
    return new Response(null, { status: 101, webSocket: client });
  }

  async init(request) {
    // Phòng đang chơi (chưa quá 12 giờ, chưa kết thúc) → Worker đổi mã khác.
    if (this.s && this.s.phase !== 'final' && this.live()) return new Response('busy', { status: 409 });
    const body = await request.json().catch(() => null);
    const { questions, roundTitles } = flattenRounds(body?.rounds);
    if (!questions.length) return Response.json({ error: 'Bộ đề chưa có câu hỏi hợp lệ.' }, { status: 400 });
    for (const ws of this.sockets.keys()) ws.close(4004, 'expired');
    this.sockets.clear();
    const now = Date.now();
    this.s = {
      title: cleanText(body.title, 200) || 'Đố Kinh Thánh',
      setId: cleanText(body.setId, 64),
      hostKey: crypto.randomUUID(),
      createdAt: now,
      startedAt: null,
      endedAt: null,
      phase: 'lobby', // lobby → question → reveal → (round) → question … → final
      qi: -1,
      qStart: 0,
      deadline: 0,
      questions,
      roundTitles,
      players: {}, // pid -> { name, score, status, statusAt, answers: { [qi]: { a, gain, f, ok, ms } } }
      kicked: [],
      podium: false,
      theme: sanitizeTheme(body.theme),
    };
    await this.save();
    await this.ctx.storage.setAlarm(now + IDLE_CLOSE_MS);
    return Response.json({ hostKey: this.s.hostKey });
  }

  async onMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 2000) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const conn = this.sockets.get(ws);
    if (!conn || !this.s) return;
    const s = this.s;

    if (conn.pid) this.lastSeen.set(conn.pid, Date.now());
    if (msg.t === 'ping') {
      ws.send('{"t":"pong"}');
      if (conn.role === 'host') this.sendState(ws);
      return;
    }

    if (msg.t === 'host') {
      if (msg.key !== s.hostKey) return this.fail(ws, 'bad-key');
      conn.role = msg.view === 'display' ? 'display' : 'host';
      this.sendState(ws);
      return this.sendStaff(); // host thấy số màn chiếu
    }

    if (msg.t === 'join') {
      const pid = cleanText(msg.pid, 64);
      if (!/^[\w-]{8,64}$/.test(pid)) return this.fail(ws, 'bad-join');
      if (s.kicked.includes(pid)) return this.fail(ws, 'kicked');
      if (!s.players[pid]) {
        const name = cleanText(msg.name, MAX_NAME);
        if (!name) return this.fail(ws, 'bad-name');
        if (Object.keys(s.players).length >= MAX_PLAYERS) return this.fail(ws, 'full');
        if (s.phase === 'final') return this.fail(ws, 'no-room');
        s.players[pid] = { name: this.uniqueName(name), score: 0, answers: {} };
        await this.save();
      }
      const wasOpen = this.onlinePids().has(pid);
      // Cùng pid mở ở tab khác → đóng tab cũ.
      for (const [other, c] of this.sockets) if (other !== ws && c.pid === pid) other.close(4000, 'replaced');
      conn.role = 'player';
      conn.pid = pid;
      this.lastSeen.set(pid, Date.now());
      const p = s.players[pid];
      if (p.status !== 'online' || !wasOpen) {
        p.status = 'online';
        p.statusAt = Date.now();
        await this.save(false);
      }
      this.sendState(ws);
      return this.sendStaff();
    }

    if (msg.t === 'answer' && conn.role === 'player') return this.answer(ws, conn.pid, msg);
    if (msg.t === 'leave' && conn.role === 'player') {
      const p = s.players[conn.pid];
      if (p) {
        p.status = 'left';
        p.statusAt = Date.now();
        await this.save(false);
      }
      try {
        ws.close(1000, 'left');
      } catch {}
      return this.onClose(ws);
    }

    if (conn.role !== 'host') return;
    if (msg.t === 'next') {
      // Host gửi kèm bước đang thấy (at: 'phase:qi'); lệch (máy chủ vừa tự công bố) → bỏ, tránh nhảy 2 bước.
      if (msg.at !== undefined && msg.at !== `${s.phase}:${s.qi}`) return;
      return this.next();
    }
    if (msg.t === 'end') return this.finish();
    if (msg.t === 'podium') {
      if (s.phase !== 'final' || s.podium !== false) return;
      s.podium = true;
      await this.save();
      return this.broadcast();
    }
    if (msg.t === 'kick') {
      const pid = cleanText(msg.pid, 64);
      if (!s.players[pid]) return;
      delete s.players[pid];
      s.kicked.push(pid);
      this.lastSeen.delete(pid);
      for (const [other, c] of this.sockets) {
        if (c.pid === pid) {
          this.fail(other, 'kicked');
          this.sockets.delete(other);
        }
      }
      await this.save();
      if (this.allAnswered()) return this.reveal();
      return this.broadcast();
    }
  }

  /** Đang hỏi và mọi người còn kết nối đều đã trả lời. */
  allAnswered() {
    const s = this.s;
    const online = this.onlinePids();
    return s.phase === 'question' && online.size > 0 && [...online].every((p) => s.players[p]?.answers[s.qi]);
  }

  uniqueName(name) {
    const taken = new Set(Object.values(this.s.players).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) if (!taken.has(`${name} ${i}`.toLowerCase())) return `${name} ${i}`;
  }

  async answer(ws, pid, msg) {
    const s = this.s;
    const player = s.players[pid];
    const q = s.questions[s.qi];
    const now = Date.now();
    if (!player || s.phase !== 'question' || msg.q !== s.qi || player.answers[s.qi]) return;
    if (now > s.deadline + GRACE_MS) return;
    const result = grade(q, msg.a);
    if (!result) return;
    const { a, f } = result;
    const gain = f > 0 ? Math.round(f * scoreFor(q.points, s.deadline - now + GRACE_MS, q.time * 1000)) : 0;
    const ms = Math.min(q.time * 1000, Math.max(0, now - s.qStart)); // đo ở máy chủ, không tin đồng hồ máy khách
    player.answers[s.qi] = { a, gain, f, ok: f === 1, ms };
    player.score += gain;
    this.sendState(ws);
    // Ai đang trong phòng cũng đã trả lời → công bố luôn, khỏi chờ hết giờ.
    const online = this.onlinePids();
    if ([...online].every((p) => s.players[p]?.answers[s.qi])) return this.reveal();
    this.sendStaff();
  }

  onlinePids() {
    const set = new Set();
    for (const c of this.sockets.values()) if (c.role === 'player' && this.s.players[c.pid]) set.add(c.pid);
    return set;
  }

  async next() {
    const s = this.s;
    if (s.phase === 'question') return this.reveal();
    if (s.phase === 'final') return;
    const nextQ = s.qi + 1;
    if (s.phase === 'reveal') {
      const last = nextQ >= s.questions.length;
      if (last) return this.finish();
      if (s.questions[nextQ].r !== s.questions[s.qi].r) {
        s.phase = 'round';
        await this.save();
        return this.broadcast();
      }
    }
    // lobby / round / reveal giữa vòng → câu tiếp theo
    const q = s.questions[nextQ];
    if (!q) return this.finish();
    const now = Date.now();
    if (!s.startedAt) s.startedAt = now;
    s.phase = 'question';
    s.qi = nextQ;
    s.qStart = now;
    s.deadline = now + q.time * 1000;
    await this.save();
    await this.ctx.storage.setAlarm(s.deadline + GRACE_MS);
    this.broadcast();
  }

  async reveal() {
    if (this.s.phase !== 'question') return;
    this.s.phase = 'reveal';
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + IDLE_CLOSE_MS);
    this.broadcast();
  }

  async finish() {
    if (this.s.phase === 'final') return;
    this.s.phase = 'final';
    this.s.podium = false;
    this.s.endedAt = Date.now();
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + FINAL_CLOSE_MS);
    this.broadcast();
  }

  async alarm() {
    const s = this.s;
    if (!s) return;
    const now = Date.now();
    if (s.phase === 'question') {
      if (now >= s.deadline) return this.reveal();
      return this.ctx.storage.setAlarm(s.deadline + GRACE_MS);
    }
    if (now - s.updatedAt >= IDLE_DELETE_MS - 60_000) {
      for (const ws of this.sockets.keys()) ws.close(4004, 'expired');
      this.sockets.clear();
      this.s = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    const closeAt = s.phase === 'final' ? s.endedAt + FINAL_CLOSE_MS : s.updatedAt + IDLE_CLOSE_MS;
    if (now >= closeAt - 1000) {
      // Host quên bấm "Hiện xếp hạng" → tự công bố trước khi đóng.
      if (s.phase === 'final' && s.podium === false) {
        s.podium = true;
        await this.save(false);
        this.broadcast();
      }
      // Đã kết thúc: đóng êm (trình duyệt giữ màn kết quả). Bỏ dở: báo lỗi để trình duyệt thôi nối lại.
      for (const ws of [...this.sockets.keys()]) s.phase === 'final' ? ws.close(4005, 'ended') : this.fail(ws, 'closed');
      this.sockets.clear();
    }
    // ponytail: người vào lại sau khi đã đóng chỉ bị cắt ở lần dọn 24 giờ — hiếm, chấp nhận.
    await this.ctx.storage.setAlarm(this.sockets.size ? closeAt : s.updatedAt + IDLE_DELETE_MS);
  }

  onClose(ws) {
    const conn = this.sockets.get(ws);
    if (!this.sockets.delete(ws)) return;
    const s = this.s;
    if (!s) return;
    // Rớt mạng (không phải tự rời) và không còn tab nào khác của người này → mất kết nối.
    const p = conn.role === 'player' ? s.players[conn.pid] : null;
    if (p && p.status !== 'left' && !this.onlinePids().has(conn.pid)) {
      p.status = 'offline';
      p.statusAt = Date.now();
      this.save(false).catch(() => {});
    }
    // Người còn lại đều đã trả lời → công bố.
    if (this.allAnswered()) return void this.reveal();
    this.sendStaff();
  }

  fail(ws, code) {
    try {
      ws.send(JSON.stringify({ t: 'error', code }));
      ws.close(4001, code);
    } catch {}
  }

  /** Xếp hạng (dùng ở mọi nơi): câu đúng ↓ → tổng thời gian ↑ → điểm ↓ → tên. */
  leaderboard() {
    const s = this.s;
    // Câu đã hỏi xong: trước câu hiện tại, cộng câu hiện tại nếu đã qua lúc hỏi. Không trả lời = đủ thời gian câu.
    const done = s.qi < 0 ? 0 : s.phase === 'question' ? s.qi : s.qi + 1;
    return Object.entries(s.players)
      .map(([pid, p]) => {
        let time = 0;
        for (let i = 0; i < done; i++) time += p.answers[i]?.ms ?? s.questions[i].time * 1000;
        // Chỉ tính câu đã công bố → thứ tự không lộ ai vừa trả lời đúng câu đang hỏi.
        let correct = 0;
        let score = 0;
        for (let i = 0; i < done; i++) {
          if (p.answers[i]?.ok) correct++;
          score += p.answers[i]?.gain ?? 0;
        }
        return { pid, name: p.name, score, correct, time, left: p.status === 'left' };
      })
      .sort((a, b) => a.left - b.left || b.correct - a.correct || a.time - b.time || b.score - a.score || a.name.localeCompare(b.name));
  }

  /** Trạng thái chung (không lộ đáp án khi đang hỏi). */
  baseState() {
    const s = this.s;
    const q = s.questions[s.qi];
    const state = {
      t: 'state',
      phase: s.phase,
      title: s.title,
      total: s.questions.length,
      rounds: s.roundTitles.length,
      players: Object.keys(s.players).length,
    };
    if (s.phase === 'final') state.podium = s.podium !== false; // phòng cũ (chưa có cờ) coi như đã công bố
    if (q && s.phase !== 'lobby') {
      const showAnswer = s.phase !== 'question';
      state.q = {
        index: s.qi,
        round: q.r,
        roundTitle: s.roundTitles[q.r],
        type: q.type,
        prompt: q.prompt,
        image: q.image,
        time: q.time,
        points: q.points,
        remainingMs: s.phase === 'question' ? Math.max(0, s.deadline - Date.now()) : 0,
        // Phần được xem khi đang hỏi — không có đáp án.
        ...(q.type === 'choice' && { options: q.options }),
        ...(q.type === 'blanks' && { parts: q.parts, bank: q.bank }),
        ...(q.type === 'match' && { left: q.left, right: q.right }),
        ...(showAnswer && { scripture: q.scripture, stats: this.stats(s.qi), ...this.solution(q, s.qi) }),
      };
    }
    return state;
  }

  /** Đáp án để công bố, theo dạng câu. */
  solution(q, qi) {
    if (q.type === 'choice') return { correct: q.correct, counts: this.counts(qi) };
    if (q.type === 'text' || q.type === 'ref') return { answers: q.answers };
    if (q.type === 'blanks') return { blanks: q.blanks };
    return { key: q.key };
  }

  counts(qi) {
    const counts = this.s.questions[qi].options.map(() => 0);
    for (const p of Object.values(this.s.players)) {
      const a = p.answers[qi]?.a;
      if (a !== undefined) counts[a]++;
    }
    return counts;
  }

  /** Số người trả lời / đúng hết / đúng một phần. */
  stats(qi) {
    const st = { answered: 0, right: 0, partial: 0 };
    for (const p of Object.values(this.s.players)) {
      const x = p.answers[qi];
      if (!x) continue;
      st.answered++;
      if (x.ok) st.right++;
      else if (x.f > 0) st.partial++;
    }
    return st;
  }

  /** Trạng thái hiện tại của người chơi: còn tab mở → online; 'left' giữ nguyên; còn lại → offline. */
  presence(pid, p, open, now) {
    const status = p.status === 'left' ? 'left' : open.has(pid) ? 'online' : 'offline';
    const seen = this.lastSeen.get(pid);
    return {
      status,
      statusAgo: now - (p.statusAt ?? this.s.updatedAt),
      lastSeenAgo: open.has(pid) && seen ? now - seen : null,
      online: status === 'online',
    };
  }

  stateFor(conn, board = this.leaderboard()) {
    const s = this.s;
    const state = this.baseState();
    const asking = s.phase === 'question';
    const cur = s.questions[s.qi];
    const hidden = s.phase === 'final' && !state.podium; // đang tổng kết: chưa lộ hạng cho phòng
    const showBoard = s.phase === 'round' || s.phase === 'final';
    if (showBoard && (!hidden || conn.role === 'host')) {
      state.top = board.filter((p) => !p.left).slice(0, TOP_N).map(({ name, score, correct, time }) => ({ name, score, correct, time }));
    }
    const open = this.onlinePids();

    if (conn.role === 'display' || conn.role === 'host') {
      const active = Object.values(s.players).filter((p) => p.status !== 'left');
      state.names = active.map((p) => p.name);
      state.online = open.size;
      if (s.theme) state.theme = s.theme;
      if (asking && conn.role === 'display') state.answered = active.filter((p) => p.answers[s.qi]).length;
    }
    if (conn.role === 'display') {
      state.display = true;
      return state;
    }

    if (conn.role === 'host') {
      const now = Date.now();
      const withQ = cur && (asking || s.phase === 'reveal');
      state.host = true;
      state.displays = [...this.sockets.values()].filter((c) => c.role === 'display').length;
      state.roster = board.map((p) => {
        const x = withQ ? s.players[p.pid].answers[s.qi] : undefined;
        return {
          ...p,
          ...this.presence(p.pid, s.players[p.pid], open, now),
          ...(withQ && { answered: Boolean(x), ...(x && { a: x.a, f: x.f ?? (x.ok ? 1 : 0), ms: x.ms ?? null }) }),
        };
      });
      if (asking) state.answered = state.roster.filter((p) => p.answered).length;
      if (withQ) {
        const xs = Object.values(s.players).map((p) => p.answers[s.qi]).filter(Boolean);
        const ms = xs.map((x) => x.ms).filter((v) => v != null);
        state.live = {
          ...this.stats(s.qi),
          ...(cur.type === 'choice' && { counts: this.counts(s.qi) }),
          avgMs: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null,
        };
      }
      if (asking) {
        const sol = this.solution(cur, s.qi);
        delete sol.counts; // số chọn từng ô nằm ở live.counts
        state.peek = { ...sol, scripture: cur.scripture };
      }
      if (s.phase !== 'final') {
        const nq = s.questions[s.qi + 1];
        state.upNext = nq
          ? { index: s.qi + 1, type: nq.type, prompt: nq.prompt, image: nq.image, roundTitle: s.roundTitles[nq.r], newRound: nq.r !== cur?.r }
          : null;
      }
      if (s.phase === 'final') {
        state.results = {
          startedAt: s.startedAt,
          endedAt: s.endedAt,
          setId: s.setId,
          questions: s.questions.map((q, i) => ({ type: q.type, prompt: q.prompt, answer: answerSummary(q), ...this.stats(i) })),
        };
      }
      return state;
    }

    const me = s.players[conn.pid];
    if (!me) return state;
    const mineRow = board.find((p) => p.pid === conn.pid);
    const rank = hidden ? null : board.indexOf(mineRow) + 1;
    state.me = { name: me.name, score: me.score, rank, correct: mineRow.correct, time: mineRow.time };
    const mine = s.qi >= 0 ? me.answers[s.qi] : undefined;
    if (state.q) {
      state.q.mine = mine ? mine.a : null;
      if (!asking) {
        state.q.gain = mine ? mine.gain : 0;
        state.q.f = mine ? mine.f ?? (mine.ok ? 1 : 0) : 0;
        state.q.ms = mine?.ms ?? null;
      }
    }
    return state;
  }

  sendState(ws, board) {
    const conn = this.sockets.get(ws);
    if (!conn) return;
    try {
      ws.send(JSON.stringify(this.stateFor(conn, board)));
    } catch {}
  }

  /** Bảng điều khiển + màn chiếu (danh sách tên, số đã trả lời, số màn chiếu…). */
  sendStaff() {
    const board = this.leaderboard();
    for (const [ws, c] of this.sockets) if (c.role === 'host' || c.role === 'display') this.sendState(ws, board);
  }

  broadcast() {
    const board = this.leaderboard();
    for (const [ws, c] of this.sockets) if (c.role) this.sendState(ws, board);
  }
}
/** Route /quiz/* của Worker. Trả null nếu không phải đường dẫn quiz. */
export async function handleQuiz(request, env, key, cors, isApproved, json) {
  if (key === 'quiz/ws') {
    const pin = new URL(request.url).searchParams.get('pin') || '';
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'Cần WebSocket' }, 426, cors);
    if (!/^\d{6}$/.test(pin)) return json({ error: 'Mã phòng gồm 6 số' }, 400, cors);
    return env.QUIZ.get(env.QUIZ.idFromName(pin)).fetch(request);
  }
  if (key === 'quiz/rooms') {
    if (request.method !== 'POST') return json({ error: 'Phương thức không hỗ trợ' }, 405, cors);
    if (!(await isApproved(request, env))) {
      return json({ error: 'Cần đăng nhập dashboard bằng tài khoản đã được duyệt.' }, 401, cors);
    }
    const body = await request.text();
    if (body.length > 500_000) return json({ error: 'Bộ đề quá lớn.' }, 413, cors);
    for (let attempt = 0; attempt < 8; attempt++) {
      const pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      const res = await env.QUIZ.get(env.QUIZ.idFromName(pin)).fetch('https://quiz/init', { method: 'POST', body });
      if (res.status === 409) continue;
      const data = await res.json();
      if (!res.ok) return json(data, res.status, cors);
      return json({ pin, hostKey: data.hostKey }, 200, cors);
    }
    return json({ error: 'Không tạo được phòng, thử lại.' }, 503, cors);
  }
  return null;
}
