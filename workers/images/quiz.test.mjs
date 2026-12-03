// Kiểm tra phòng Đố Kinh Thánh: 1 host + 30 người chơi qua WebSocket trên wrangler dev.
// Chạy: node workers/images/quiz.test.mjs
import { spawn } from 'node:child_process';
import http from 'node:http';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

const workerDir = fileURLToPath(new URL('.', import.meta.url));
const auth = http
  .createServer((req, res) => {
    const ok = req.headers.authorization === 'Bearer good';
    res.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' });
    res.end(ok ? 'true' : '{"message":"invalid"}');
  })
  .listen(8798);

const vars = ['SUPABASE_URL:http://127.0.0.1:8798', 'SUPABASE_ANON_KEY:x', 'ALLOWED_ORIGINS:http://localhost:5174'];
const dev = spawn('npx', ['wrangler@4', 'dev', '--port', '8789', '--ip', '127.0.0.1', ...vars.flatMap((v) => ['--var', v])], {
  cwd: workerDir,
  env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
});
let log = '';
dev.stdout.on('data', (d) => (log += d));
dev.stderr.on('data', (d) => (log += d));

const base = 'http://127.0.0.1:8789';
for (let i = 0; i < 60; i++) {
  try { await fetch(`${base}/_usage`); break; } catch { await new Promise((r) => setTimeout(r, 1000)); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Một kết nối: giữ trạng thái mới nhất, chờ được tới khi thoả điều kiện. */
function connect(pin, hello) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/quiz/ws?pin=${pin}`);
  const c = { ws, state: null, frames: [], error: null };
  ws.addEventListener('open', () => hello && ws.send(JSON.stringify(hello)));
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    c.frames.push(msg);
    if (msg.t === 'state') c.state = msg;
    if (msg.t === 'error') c.error = msg.code;
  });
  c.send = (m) => ws.send(JSON.stringify(m));
  c.until = async (pred, label, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (pred(c)) return c;
      await sleep(25);
    }
    throw new Error(`timeout: ${label} (state=${JSON.stringify(c.state)?.slice(0, 300)} error=${c.error})`);
  };
  return c;
}

const rounds = [
  {
    title: 'Cựu Ước',
    questions: [
      { prompt: 'Ai đóng tàu?', options: ['Nô-ê', 'Áp-ra-ham', 'Môi-se', 'Đa-vít'], correct: 0, time: 10, points: 1000, scripture: 'Sáng 6:14' },
      { prompt: 'Đa-vít đánh ai?', options: ['Sau-lơ', 'Gô-li-át'], correct: 1, time: 5, points: 1000 },
    ],
  },
  { title: 'Tân Ước', questions: [{ prompt: 'Chúa Giê-xu sinh tại?', options: ['Na-xa-rét', 'Bết-lê-hem', 'Giê-ru-sa-lem'], correct: 1, time: 10, points: 0 }] },
  { title: 'Rỗng', questions: [{ prompt: '', options: ['a'] }] }, // câu lỗi → bị bỏ
  {
    title: 'Các dạng khác',
    questions: [
      { type: 'text', prompt: 'Ai dẫn dân Y-sơ-ra-ên ra khỏi Ai Cập?', answers: ['Môi-se', 'Moses'], time: 20 },
      { type: 'ref', prompt: 'Vì Đức Chúa Trời yêu thương thế gian…', answers: ['Giăng 3:16'], time: 20, image: 'site/0f8e2c1a-1111-4222-8333-944455556666.webp' },
      { type: 'blanks', sentence: 'Ban đầu có [Ngôi Lời], Ngôi Lời ở cùng [Đức Chúa Trời].', distractors: ['Môi-se'], time: 20 },
      { type: 'match', prompt: 'Nối người với sách', pairs: [{ left: 'Môi-se', right: 'Xuất Ê-díp-tô Ký' }, { left: 'Đa-vít', right: 'Thi Thiên' }, { left: 'Phao-lô', right: 'Rô-ma' }], time: 20 },
      { type: 'text', prompt: 'Lỗi: không có đáp án', answers: [] },
      { type: 'ref', prompt: 'Lỗi: địa chỉ không hiểu', answers: ['Xyz 1:1'] },
      { type: 'blanks', sentence: 'Không có ô trống' },
      { type: 'match', pairs: [{ left: 'a', right: 'b' }] },
    ],
  },
];

const create = (token, body) =>
  fetch(`${base}/quiz/rooms`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: 'http://localhost:5174' }, body: JSON.stringify(body) });

try {
  assert.equal((await create('bad', { title: 'x', rounds })).status, 401, 'sai token phải 401');
  assert.equal((await create('good', { title: 'x', rounds: [] })).status, 400, 'đề rỗng phải 400');
  const pre = await fetch(`${base}/quiz/rooms`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5174' } });
  assert.match(pre.headers.get('access-control-allow-methods') || '', /POST/, 'CORS phải cho POST');
  const res = await create('good', { title: 'Đố vui test', setId: 'abc', rounds });
  assert.equal(res.status, 200);
  const { pin, hostKey } = await res.json();
  assert.match(pin, /^\d{6}$/);

  const ghost = connect(pin === '999999' ? '999998' : '999999', { t: 'join', pid: crypto.randomUUID(), name: 'X' });
  await ghost.until((c) => c.error === 'no-room', 'phòng không tồn tại');

  const badHost = connect(pin, { t: 'host', key: 'nope' });
  await badHost.until((c) => c.error === 'bad-key', 'sai host key');

  const host = connect(pin, { t: 'host', key: hostKey });
  await host.until((c) => c.state?.host && c.state.phase === 'lobby', 'host vào sảnh');
  assert.equal(host.state.total, 7, 'câu lỗi phải bị bỏ');
  assert.equal(host.state.rounds, 3);

  const N = 30;
  const pids = Array.from({ length: N }, () => crypto.randomUUID());
  const players = pids.map((pid, i) => connect(pin, { t: 'join', pid, name: i === 1 ? 'Người 0' : `Người ${i}` }));
  await Promise.all(players.map((p) => p.until((c) => c.state?.phase === 'lobby' && c.state.me, 'người chơi vào sảnh')));
  await host.until((c) => c.state.roster.length === N && c.state.roster.every((p) => p.online), 'host thấy 30 người');
  assert.equal(players[1].state.me.name, 'Người 0 2', 'tên trùng phải thêm số');

  // Câu 1: trả lời lệch giờ, người 5 sai → tất cả trả lời xong thì tự công bố.
  host.send({ t: 'next' });
  await Promise.all(players.map((p) => p.until((c) => c.state.phase === 'question', 'câu 1')));
  for (let i = 0; i < N; i++) {
    players[i].send({ t: 'answer', q: 0, a: i === 5 ? 2 : 0 });
    if (i % 10 === 0) await sleep(300);
  }
  players[3].send({ t: 'answer', q: 0, a: 1 }); // trả lời lần 2 → bỏ qua
  await Promise.all(players.map((p) => p.until((c) => c.state.phase === 'reveal', 'tự công bố câu 1')));
  assert.equal(players[0].state.q.correct, 0);
  assert.deepEqual(players[0].state.q.counts, [N - 1, 0, 1, 0]);
  assert.ok(players[0].state.q.gain > 900, `trả lời sớm gần đủ điểm (${players[0].state.q.gain})`);
  assert.ok(players[29].state.q.gain < players[0].state.q.gain, 'trả lời muộn ít điểm hơn');
  assert.equal(players[5].state.q.gain, 0);
  assert.equal(players[3].state.q.mine, 0, 'lần trả lời thứ 2 không đè');
  assert.equal(players[0].state.q.scripture, 'Sáng 6:14');

  // Câu 2: người 7 không trả lời → hết 5 giây máy chủ tự công bố; trả lời trễ bị từ chối.
  host.send({ t: 'next' });
  await Promise.all(players.map((p) => p.until((c) => c.state.phase === 'question' && c.state.q.index === 1, 'câu 2')));
  for (let i = 0; i < N; i++) if (i !== 7) players[i].send({ t: 'answer', q: 1, a: 1 });
  await host.until((c) => c.state.answered === N - 1, 'host thấy 29 đã trả lời');
  assert.equal(host.state.phase, 'question', 'còn người chưa trả lời → chưa công bố');
  await players[7].until((c) => c.state.phase === 'reveal', 'hết giờ tự công bố', 9000);
  const score7 = players[7].state.me.score;
  players[7].send({ t: 'answer', q: 1, a: 1 });
  await sleep(300);
  assert.equal(players[7].state.me.score, score7, 'trả lời trễ không được điểm');
  assert.equal(players[7].state.q.gain, 0);

  // Rớt mạng rồi vào lại cùng pid → giữ điểm.
  const before = players[0].state.me.score;
  players[0].ws.close();
  await host.until((c) => c.state.roster.find((p) => p.pid === pids[0])?.online === false, 'host thấy người 0 offline');
  players[0] = connect(pin, { t: 'join', pid: pids[0], name: 'tên khác' });
  await players[0].until((c) => c.state?.me, 'vào lại');
  assert.equal(players[0].state.me.score, before, 'vào lại phải giữ điểm');
  assert.equal(players[0].state.me.name, 'Người 0', 'vào lại giữ tên cũ');

  // Hết vòng 1 → bảng xếp hạng vòng.
  host.send({ t: 'next' });
  await players[0].until((c) => c.state.phase === 'round', 'bảng xếp hạng vòng');
  assert.ok(players[0].state.top.length === 10 && players[0].state.top[0].score >= players[0].state.top[9].score);

  // Đuổi người 9.
  host.send({ t: 'kick', pid: pids[9] });
  await players[9].until((c) => c.error === 'kicked', 'bị mời ra');
  await host.until((c) => c.state.roster.length === N - 1, 'host bớt 1 người');

  host.send({ t: 'next' });
  await players[0].until((c) => c.state.phase === 'question' && c.state.q.round === 1, 'vòng 2');
  const correctBefore = (await host.until((c) => c.state.roster, 'roster')).state.roster.find((p) => p.pid === pids[0]).correct;
  const scoreBefore = players[0].state.me.score;
  players[0].send({ t: 'answer', q: 2, a: 1 });
  await players[0].until((c) => c.state.q.mine === 1, 'trả lời câu không tính điểm');
  host.send({ t: 'next' }); // công bố sớm
  await players[0].until((c) => c.state.phase === 'reveal', 'host công bố sớm');
  assert.equal(players[0].state.me.score, scoreBefore, 'câu không tính điểm không cộng điểm');
  await host.until((c) => c.state.roster.find((p) => p.pid === pids[0]).correct === correctBefore + 1, 'câu không tính điểm vẫn đếm là đúng');

  // Vòng 3: các dạng câu khác. ask() mở câu, các người chơi trả lời, host công bố sớm.
  host.send({ t: 'next' });
  await players[0].until((c) => c.state.phase === 'round', 'hết vòng 2');
  const ask = async (index, answersFor) => {
    host.send({ t: 'next' });
    await players[0].until((c) => c.state.phase === 'question' && c.state.q.index === index, `câu ${index + 1}`);
    const q = players[0].state.q;
    for (const [i, a] of answersFor(q).entries()) players[i].send({ t: 'answer', q: index, a });
    await sleep(300);
    host.send({ t: 'next' });
    await players[0].until((c) => c.state.phase === 'reveal' && c.state.q.index === index, `công bố câu ${index + 1}`);
    return q;
  };
  const f = (i) => players[i].state.q.f;

  const qText = await ask(3, () => ['moi se', 'Áp-ra-ham', 'MOSES']);
  assert.equal(qText.type, 'text');
  assert.deepEqual([f(0), f(1), f(2)], [1, 0, 1], 'đáp án gõ: không dấu / cách ghi khác vẫn đúng');
  assert.deepEqual(players[0].state.q.answers, ['Môi-se', 'Moses']);

  const qRef = await ask(4, () => ['gi 3.16', 'Giăng 3:17', 'John 3 16']);
  assert.equal(qRef.image, 'site/0f8e2c1a-1111-4222-8333-944455556666.webp');
  assert.deepEqual([f(0), f(1), f(2)], [1, 0, 1], 'địa chỉ Kinh Thánh viết tắt / tiếng Anh');
  assert.deepEqual(players[0].state.q.answers, ['Giăng 3:16']);

  const words = ['Ngôi Lời', 'Đức Chúa Trời'];
  const qBlanks = await ask(5, (q) => {
    const right = words.map((w) => q.bank.indexOf(w));
    const wrong = q.bank.indexOf('Môi-se');
    return [right, [right[1], right[0]], [right[0], wrong]];
  });
  assert.equal(qBlanks.bank.length, 3);
  assert.equal(qBlanks.blanks, undefined, 'không lộ đáp án ô trống khi đang hỏi');
  assert.deepEqual(qBlanks.parts, ['Ban đầu có ', null, ', Ngôi Lời ở cùng ', null, '.']);
  assert.deepEqual([f(0), f(1), f(2)], [1, 0, 0.5], 'kéo chữ: chấm theo từng ô');
  assert.ok(players[2].state.q.gain > 0 && players[2].state.q.gain < players[0].state.q.gain, 'đúng một phần → một phần điểm');
  assert.deepEqual(players[0].state.q.blanks, words);

  const books = ['Xuất Ê-díp-tô Ký', 'Thi Thiên', 'Rô-ma'];
  const qMatch = await ask(6, (q) => {
    const right = books.map((b) => q.right.indexOf(b));
    return [right, [right[1], right[0], right[2]], [0, 0, 1]];
  });
  assert.equal(qMatch.key, undefined, 'không lộ đáp án nối khi đang hỏi');
  assert.deepEqual([f(0), f(1)], [1, 1 / 3], 'nối cột: chấm theo từng cặp');
  assert.equal(players[2].state.q.mine, null, 'trả lời sai định dạng (trùng ô) bị bỏ');
  assert.deepEqual(players[0].state.q.stats, { answered: 2, right: 1, partial: 1 });

  host.send({ t: 'next' });
  await host.until((c) => c.state.phase === 'final' && c.state.results, 'kết thúc');
  assert.equal(host.state.results.questions.length, 7);
  assert.equal(host.state.results.questions[5].answer, 'Ban đầu có Ngôi Lời, Ngôi Lời ở cùng Đức Chúa Trời.');
  assert.match(host.state.results.questions[6].answer, /Môi-se → Xuất Ê-díp-tô Ký/);
  assert.equal(host.state.results.setId, 'abc');
  await players[0].until((c) => c.state.phase === 'final' && c.state.top, 'người chơi thấy kết quả');

  // Không frame nào trong lúc hỏi lộ đáp án (cả host).
  for (const c of [host, ...players]) {
    for (const fr of c.frames) {
      if (fr.phase !== 'question') continue;
      for (const k of ['correct', 'answers', 'blanks', 'key', 'counts', 'stats']) assert.equal(fr.q?.[k], undefined, `lộ ${k} khi đang hỏi`);
    }
  }
  // Phòng đã kết thúc: người mới không vào được, tạo phòng khác vẫn được.
  const late = connect(pin, { t: 'join', pid: crypto.randomUUID(), name: 'Muộn' });
  await late.until((c) => c.error === 'no-room', 'phòng đã kết thúc');
  console.log('ALL QUIZ TESTS PASSED');
} catch (error) {
  console.log('FAILED:', error.message);
  console.log(log.slice(-3000));
  process.exitCode = 1;
} finally {
  dev.kill();
  auth.close();
  setTimeout(() => process.exit(), 300);
}
