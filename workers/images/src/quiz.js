// Đố Kinh Thánh trực tiếp: mỗi phòng (mã PIN 6 số) là một Durable Object QuizRoom.
// Host (dashboard) và người chơi (landing /do-vui) nối WebSocket tới đây; máy chủ giữ giờ và tính điểm,
// đáp án đúng chỉ gửi đi khi đã công bố (kể cả màn hình host — máy chiếu ai cũng thấy).
//
// Tin nhắn từ trình duyệt: { t: 'join', pid, name } | { t: 'host', key } | { t: 'answer', q, a } | { t: 'ping' }
//   host thêm: { t: 'next' } (bắt đầu / công bố sớm / câu tiếp) | { t: 'end' } | { t: 'kick', pid }
// Máy chủ gửi: { t: 'state', ... } (ảnh chụp trạng thái riêng cho từng người) | { t: 'error', code } | { t: 'pong' }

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
    this.sockets = new Map(); // WebSocket -> { role: 'host' | 'player' | null, pid }
    this.s = null;
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get('s')) || null;
    });
  }

  live() {
    const s = this.s;
    return Boolean(s) && (s.phase === 'final' || Date.now() - s.createdAt < ROOM_TTL_MS);
  }

  async save() {
    this.s.updatedAt = Date.now();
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
      players: {}, // pid -> { name, score, answers: { [qi]: { a, gain } } }
      kicked: [],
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

    if (msg.t === 'ping') return ws.send('{"t":"pong"}');

    if (msg.t === 'host') {
      if (msg.key !== s.hostKey) return this.fail(ws, 'bad-key');
      conn.role = 'host';
      return this.sendState(ws);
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
      // Cùng pid mở ở tab khác → đóng tab cũ.
      for (const [other, c] of this.sockets) if (other !== ws && c.pid === pid) other.close(4000, 'replaced');
      conn.role = 'player';
      conn.pid = pid;
      this.sendState(ws);
      return this.sendHosts();
    }

    if (msg.t === 'answer' && conn.role === 'player') return this.answer(ws, conn.pid, msg);

    if (conn.role !== 'host') return;
    if (msg.t === 'next') return this.next();
    if (msg.t === 'end') return this.finish();
    if (msg.t === 'kick') {
      const pid = cleanText(msg.pid, 64);
      if (!s.players[pid]) return;
      delete s.players[pid];
      s.kicked.push(pid);
      for (const [other, c] of this.sockets) {
        if (c.pid === pid) {
          this.fail(other, 'kicked');
          this.sockets.delete(other);
        }
      }
      await this.save();
      return this.broadcast();
    }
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
    player.answers[s.qi] = { a, gain, f, ok: f === 1 };
    player.score += gain;
    this.sendState(ws);
    // Ai đang trong phòng cũng đã trả lời → công bố luôn, khỏi chờ hết giờ.
    const online = this.onlinePids();
    if ([...online].every((p) => s.players[p]?.answers[s.qi])) return this.reveal();
    this.sendHosts();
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
      // Đã kết thúc: đóng êm (trình duyệt giữ màn kết quả). Bỏ dở: báo lỗi để trình duyệt thôi nối lại.
      for (const ws of [...this.sockets.keys()]) s.phase === 'final' ? ws.close(4005, 'ended') : this.fail(ws, 'closed');
      this.sockets.clear();
    }
    // ponytail: người vào lại sau khi đã đóng chỉ bị cắt ở lần dọn 24 giờ — hiếm, chấp nhận.
    await this.ctx.storage.setAlarm(this.sockets.size ? closeAt : s.updatedAt + IDLE_DELETE_MS);
  }

  onClose(ws) {
    if (!this.sockets.delete(ws)) return;
    // Người còn lại đều đã trả lời → công bố.
    const s = this.s;
    if (s?.phase === 'question') {
      const online = this.onlinePids();
      if (online.size && [...online].every((p) => s.players[p]?.answers[s.qi])) return void this.reveal();
    }
    this.sendHosts();
  }

  fail(ws, code) {
    try {
      ws.send(JSON.stringify({ t: 'error', code }));
      ws.close(4001, code);
    } catch {}
  }

  leaderboard() {
    const s = this.s;
    return Object.entries(s.players)
      .map(([pid, p]) => ({
        pid,
        name: p.name,
        score: p.score,
        correct: Object.values(p.answers).filter((x) => x.ok).length,
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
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

  stateFor(conn) {
    const s = this.s;
    const state = this.baseState();
    const board = this.leaderboard();
    const showBoard = s.phase === 'round' || s.phase === 'final';
    if (showBoard) state.top = board.slice(0, TOP_N).map(({ name, score, correct }) => ({ name, score, correct }));

    if (conn.role === 'host') {
      const online = this.onlinePids();
      state.host = true;
      state.roster = board.map((p) => ({
        ...p,
        online: online.has(p.pid),
        answered: s.phase === 'question' ? Boolean(s.players[p.pid].answers[s.qi]) : undefined,
      }));
      if (s.phase === 'question') state.answered = state.roster.filter((p) => p.answered).length;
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
    const rank = board.findIndex((p) => p.pid === conn.pid) + 1;
    state.me = { name: me.name, score: me.score, rank };
    const mine = s.qi >= 0 ? me.answers[s.qi] : undefined;
    if (state.q) {
      state.q.mine = mine ? mine.a : null;
      if (s.phase !== 'question') {
        state.q.gain = mine ? mine.gain : 0;
        state.q.f = mine ? mine.f ?? (mine.ok ? 1 : 0) : 0;
      }
    }
    return state;
  }

  sendState(ws) {
    const conn = this.sockets.get(ws);
    if (!conn) return;
    try {
      ws.send(JSON.stringify(this.stateFor(conn)));
    } catch {}
  }

  sendHosts() {
    for (const [ws, c] of this.sockets) if (c.role === 'host') this.sendState(ws);
  }

  broadcast() {
    for (const [ws, c] of this.sockets) if (c.role) this.sendState(ws);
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
