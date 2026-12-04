// Kiểm tra phòng Đố Kinh Thánh: 1 host + 1 màn chiếu + 30 người chơi qua WebSocket trên wrangler dev.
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
  const c = { ws, state: null, frames: [], error: null, closeCode: null };
  ws.addEventListener('open', () => hello && ws.send(JSON.stringify(hello)));
  ws.addEventListener('close', (e) => (c.closeCode = e.code));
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

/** Thứ tự xếp hạng: người đã rời xếp cuối → câu đúng ↓ → thời gian ↑ → điểm ↓ → tên. */
const gone = (p) => (p.status === 'left' ? 1 : 0);
const cmp = (a, b) => gone(a) - gone(b) || b.correct - a.correct || a.time - b.time || b.score - a.score || a.name.localeCompare(b.name);
const assertRanked = (rows, label) => rows.forEach((p, i) => i && assert.ok(cmp(rows[i - 1], p) <= 0, `${label}: sai thứ tự ở hạng ${i + 1}`));
const status = (host, pid) => host.state.roster.find((p) => p.pid === pid)?.status;

const create = (token, body) =>
  fetch(`${base}/quiz/rooms`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: 'http://localhost:5174' }, body: JSON.stringify(body) });

try {
  assert.equal((await create('bad', { title: 'x', rounds })).status, 401, 'sai token phải 401');
  assert.equal((await create('good', { title: 'x', rounds: [] })).status, 400, 'đề rỗng phải 400');
  const pre = await fetch(`${base}/quiz/rooms`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5174' } });
  assert.match(pre.headers.get('access-control-allow-methods') || '', /POST/, 'CORS phải cho POST');
  const theme = {
    accent: '#E8A33D', background: 'site/0f8e2c1a-1111-4222-8333-944455556666.webp', dim: 5,
    music: { lobby: 'audio/0f8e2c1a-1111-4222-8333-944455556666.mp3', question: '../x.mp3', volume: 0.3 },
    results: { title: 'Chung kết', showScore: true, listCount: 99 },
    evil: '<script>',
  };
  const res = await create('good', { title: 'Đố vui test', setId: 'abc', rounds, theme });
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
  assert.deepEqual(host.state.upNext, { index: 0, type: 'choice', prompt: 'Ai đóng tàu?', image: '', roundTitle: 'Cựu Ước', newRound: true });

  // Màn chiếu: cùng host key, chỉ nhận dữ liệu công khai; host thấy đã có 1 màn chiếu.
  const display = connect(pin, { t: 'host', key: hostKey, view: 'display' });
  await display.until((c) => c.state?.display && c.state.phase === 'lobby', 'màn chiếu vào sảnh');
  await host.until((c) => c.state.displays === 1, 'host thấy màn chiếu');
  assert.equal(display.state.host, undefined);
  // Giao diện đã được máy chủ lọc: bỏ key lạ / đường dẫn sai, kẹp số trong khoảng.
  assert.deepEqual(display.state.theme, {
    accent: '#e8a33d', background: theme.background, dim: 0.9,
    music: { lobby: theme.music.lobby, volume: 0.3 },
    results: { title: 'Chung kết', showTime: true, showScore: true, listCount: 10 },
  });
  assert.deepEqual(host.state.theme, display.state.theme);
  display.send({ t: 'next' }); // màn chiếu không điều khiển được

  const N = 30;
  const pids = Array.from({ length: N }, () => crypto.randomUUID());
  const players = pids.map((pid, i) => connect(pin, { t: 'join', pid, name: i === 1 ? 'Người 0' : `Người ${i}` }));
  await Promise.all(players.map((p) => p.until((c) => c.state?.phase === 'lobby' && c.state.me, 'người chơi vào sảnh')));
  await host.until((c) => c.state.roster.length === N && c.state.roster.every((p) => p.online), 'host thấy 30 người');
  assert.equal(players[1].state.me.name, 'Người 0 2', 'tên trùng phải thêm số');
  await display.until((c) => c.state.names.length === N && c.state.online === N, 'màn chiếu thấy tên 30 người');
  assert.ok(display.state.names.includes('Người 0 2'));
  assert.equal(host.state.phase, 'lobby', 'màn chiếu gửi next bị bỏ qua');
  assert.ok(host.state.roster.every((p) => p.status === 'online' && p.lastSeenAgo >= 0 && p.statusAgo >= 0 && p.time === 0));

  // Câu 1: trả lời lệch giờ, người 5 sai → tất cả trả lời xong thì tự công bố.
  host.send({ t: 'next' });
  await Promise.all(players.map((p) => p.until((c) => c.state.phase === 'question', 'câu 1')));
  await host.until((c) => c.state.phase === 'question' && c.state.peek, 'host thấy đáp án riêng');
  assert.deepEqual(host.state.peek, { correct: 0, scripture: 'Sáng 6:14' });
  host.send({ t: 'next', at: 'lobby:-1' }); // bấm trễ từ bước cũ → bỏ qua, không công bố
  await sleep(300);
  assert.equal(host.state.phase, 'question', 'next mang bước cũ phải bị bỏ qua');
  assert.equal(host.state.q.correct, undefined, 'đáp án riêng không nằm trong q');
  assert.deepEqual(host.state.upNext, { index: 1, type: 'choice', prompt: 'Đa-vít đánh ai?', image: '', roundTitle: 'Cựu Ước', newRound: false });
  assert.deepEqual(host.state.live, { answered: 0, right: 0, partial: 0, counts: [0, 0, 0, 0], avgMs: null });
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
  const ms0 = players[0].state.q.ms;
  assert.ok(Number.isInteger(ms0) && ms0 >= 0 && ms0 <= 10000, `có thời gian trả lời (${ms0})`);
  assert.ok(players[29].state.q.ms > ms0, 'trả lời muộn hơn → thời gian lớn hơn');
  assert.equal(players[0].state.me.time, ms0);
  assert.equal(players[0].state.me.correct, 1);
  await host.until((c) => c.state.phase === 'reveal' && c.state.live?.counts, 'host thấy thống kê');
  assert.equal(host.state.peek, undefined, 'peek chỉ khi đang hỏi');
  assert.deepEqual(host.state.live.counts, [N - 1, 0, 1, 0]);
  assert.ok(host.state.live.avgMs > 0);
  assertRanked(host.state.roster, 'sau câu 1');
  assert.equal(host.state.roster[0].pid, pids[0], 'đúng + nhanh nhất đứng đầu');
  assert.equal(host.state.roster.at(-1).pid, pids[5], 'trả lời sai đứng cuối');
  const r0 = host.state.roster.find((p) => p.pid === pids[0]);
  assert.deepEqual([r0.answered, r0.a, r0.f, r0.ms], [true, 0, 1, ms0]);
  const ms7 = players[7].state.q.ms;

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
  assert.equal(players[7].state.q.ms, null, 'không trả lời → không có thời gian');
  assert.equal(players[7].state.me.time, ms7 + 5000, 'câu không trả lời tính đủ thời gian câu');
  assertRanked(host.state.roster, 'sau câu 2');

  // Rớt mạng rồi vào lại cùng pid → giữ điểm.
  const before = players[0].state.me.score;
  players[0].ws.close();
  await host.until((c) => c.state.roster.find((p) => p.pid === pids[0])?.online === false, 'host thấy người 0 offline');
  assert.equal(status(host, pids[0]), 'offline', 'rớt mạng → mất kết nối (không phải đã rời)');
  assert.equal(host.state.roster.find((p) => p.pid === pids[0]).lastSeenAgo, null);
  players[0] = connect(pin, { t: 'join', pid: pids[0], name: 'tên khác' });
  await players[0].until((c) => c.state?.me, 'vào lại');
  await host.until((c) => status(c, pids[0]) === 'online', 'host thấy người 0 vào lại');
  assert.equal(players[0].state.me.score, before, 'vào lại phải giữ điểm');
  assert.equal(players[0].state.me.name, 'Người 0', 'vào lại giữ tên cũ');

  // Hết vòng 1 → bảng xếp hạng vòng.
  host.send({ t: 'next' });
  await players[0].until((c) => c.state.phase === 'round', 'bảng xếp hạng vòng');
  await host.until((c) => c.state.phase === 'round', 'host: bảng vòng');
  assert.equal(players[0].state.top.length, 10);
  assertRanked(players[0].state.top, 'bảng vòng');
  assert.deepEqual(players[0].state.top.map((p) => p.name), host.state.roster.slice(0, 10).map((p) => p.name), 'top = 10 người đầu roster');
  assert.equal(host.state.upNext.newRound, true);
  assert.equal(host.state.upNext.roundTitle, 'Tân Ước');
  await display.until((c) => c.state.phase === 'round' && c.state.top?.length === 10, 'màn chiếu thấy bảng vòng');

  // Người 12 bấm "Rời phòng" → đã rời (không phải mất kết nối), mất tên trên màn chiếu.
  players[12].send({ t: 'leave' });
  await players[12].until((c) => c.closeCode === 1000, 'rời phòng đóng kết nối 1000');
  await host.until((c) => status(c, pids[12]) === 'left', 'host thấy người 12 đã rời');
  await display.until((c) => c.state.names.length === N - 1 && !c.state.names.includes('Người 12'), 'màn chiếu bỏ tên người đã rời');

  // Đuổi người 9.
  host.send({ t: 'kick', pid: pids[9] });
  await players[9].until((c) => c.error === 'kicked', 'bị mời ra');
  await host.until((c) => c.state.roster.length === N - 1, 'host bớt 1 người');
  assert.equal(status(host, pids[12]), 'left', 'đã rời vẫn là đã rời');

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
  assert.equal(host.state.podium, false, 'kết thúc → đang tổng kết');
  assert.ok(host.state.top?.length && host.state.upNext === undefined && host.state.live === undefined);
  assertRanked(host.state.roster, 'chung cuộc');
  assert.equal(host.state.results.questions.length, 7);
  assert.equal(host.state.results.questions[5].answer, 'Ban đầu có Ngôi Lời, Ngôi Lời ở cùng Đức Chúa Trời.');
  assert.match(host.state.results.questions[6].answer, /Môi-se → Xuất Ê-díp-tô Ký/);
  assert.equal(host.state.results.setId, 'abc');
  // Chưa công bố: người chơi không có hạng, màn chiếu không có bảng; chỉ host mới bật được.
  await players[0].until((c) => c.state.phase === 'final', 'người chơi thấy kết thúc');
  await display.until((c) => c.state.phase === 'final', 'màn chiếu thấy kết thúc');
  const hiddenOk = () => {
    assert.equal(players[0].state.podium, false);
    assert.equal(players[0].state.me.rank, null, 'chưa công bố → chưa có hạng');
    assert.equal(players[0].state.top, undefined);
    assert.ok(Number.isInteger(players[0].state.me.time) && Number.isInteger(players[0].state.me.correct));
    assert.equal(display.state.top, undefined, 'màn chiếu chưa có bảng');
    assert.equal(display.state.podium, false);
  };
  hiddenOk();
  players[1].send({ t: 'podium' });
  display.send({ t: 'podium' });
  await sleep(400);
  hiddenOk();
  assert.equal(host.state.podium, false, 'người chơi / màn chiếu không bật được bục');
  host.send({ t: 'podium' });
  await players[0].until((c) => c.state.podium === true && c.state.top, 'người chơi thấy kết quả');
  await display.until((c) => c.state.podium === true && c.state.top, 'màn chiếu thấy bục');
  const hostRank = host.state.roster.findIndex((p) => p.pid === pids[0]) + 1;
  assert.equal(players[0].state.me.rank, hostRank, 'hạng người chơi khớp roster host');
  assert.deepEqual(display.state.top.slice(0, 3).map((p) => p.name), host.state.roster.slice(0, 3).map((p) => p.name), 'bục = 3 người đầu');
  assert.ok(display.state.top.every((p) => Number.isInteger(p.time)));

  // Không frame nào trong lúc hỏi lộ đáp án trong q (cả host); màn chiếu / người chơi không bao giờ nhận dữ liệu riêng của host.
  const asked = display.frames.filter((fr) => fr.phase === 'question');
  assert.ok(asked.length >= 7 && asked.every((fr) => fr.display && Array.isArray(fr.names) && Number.isInteger(fr.answered)), 'màn chiếu nhận khung câu hỏi');
  for (const c of [host, display, ...players]) {
    for (const fr of c.frames) {
      if (c !== host) for (const k of ['roster', 'live', 'peek', 'upNext', 'results', 'displays']) assert.equal(fr[k], undefined, `lộ ${k} ra ngoài host`);
      if (fr.phase !== 'question') continue;
      for (const k of ['correct', 'answers', 'blanks', 'key', 'counts', 'stats', 'scripture']) assert.equal(fr.q?.[k], undefined, `lộ ${k} khi đang hỏi`);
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
