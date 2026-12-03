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
  assert.equal(host.state.total, 3, 'câu lỗi phải bị bỏ');
  assert.equal(host.state.rounds, 2);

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
  host.send({ t: 'next' });
  await host.until((c) => c.state.phase === 'final' && c.state.results, 'kết thúc');
  assert.equal(host.state.results.questions.length, 3);
  assert.equal(host.state.results.setId, 'abc');
  await players[0].until((c) => c.state.phase === 'final' && c.state.top, 'người chơi thấy kết quả');

  // Không frame nào trong lúc hỏi lộ đáp án (cả host).
  for (const c of [host, ...players]) {
    for (const f of c.frames) if (f.phase === 'question') assert.equal(f.q?.correct, undefined, 'lộ đáp án khi đang hỏi');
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
