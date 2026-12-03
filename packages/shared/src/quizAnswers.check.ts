// Chạy: npx tsx packages/shared/src/quizAnswers.check.ts
import assert from 'node:assert/strict';
import { answerKey, formatBibleRef, parseBibleRef, parseBlanks, refMatches, textMatches } from './quizAnswers';

assert.equal(answerKey('Môi-se'), 'moise');
assert.ok(textMatches('moi se', ['Môi-se']));
assert.ok(textMatches('  MÔISE. ', ['Môi-se']));
assert.ok(textMatches('Đa-vít', ['David', 'Đa-vít']));
assert.ok(!textMatches('', ['']));
assert.ok(!textMatches('Áp-ra-ham', ['Môi-se']));

const ref = (s: string) => {
  const r = parseBibleRef(s);
  return r && formatBibleRef(r);
};
assert.equal(ref('Giăng 3:16'), 'Giăng 3:16');
assert.equal(ref('gi 3.16'), 'Giăng 3:16');
assert.equal(ref('giang 3 16'), 'Giăng 3:16');
assert.equal(ref('John 3:16'), 'Giăng 3:16');
assert.equal(ref('1 Cô-rinh-tô 13:4-7'), '1 Cô-rinh-tô 13:4-7');
assert.equal(ref('I Corinthians 13:4'), '1 Cô-rinh-tô 13:4');
assert.equal(ref('1co 13 4'), '1 Cô-rinh-tô 13:4');
assert.equal(ref('Thi Thiên 23'), 'Thi Thiên 23');
assert.equal(ref('thi thien 119:105'), 'Thi Thiên 119:105');
assert.equal(ref('Sáng Thế 1:1'), 'Sáng Thế Ký 1:1', 'phần đầu tên đầy đủ');
assert.equal(ref('Phục truyền 6:5'), 'Phục Truyền Luật Lệ Ký 6:5');
assert.equal(ref('Khải Huyền 21:4'), 'Khải Huyền 21:4');
assert.equal(ref('Phi 4:13'), 'Phi-líp 4:13');
assert.equal(ref('Daniel 6:22'), 'Đa-ni-ên 6:22');
assert.equal(ref('Dân 6:24'), 'Dân Số Ký 6:24');
assert.equal(ref('1 Giăng 1:9'), '1 Giăng 1:9');
assert.equal(ref('Gio 1:1'), null, 'mơ hồ (Giô-suê/Gióp/Giô-ên/Giô-na)');
assert.equal(ref('3:16'), null);
assert.equal(ref('Xyz 3:16'), null);

assert.ok(refMatches('gi 3:16', ['Giăng 3:16']));
assert.ok(!refMatches('gi 3:17', ['Giăng 3:16']));
assert.ok(!refMatches('1 gi 3:16', ['Giăng 3:16']));
assert.ok(refMatches('Thi 23:1', ['Thi Thiên 23']), 'đáp án chỉ có chương');
assert.ok(refMatches('1 Cô 13:5', ['1 Cô-rinh-tô 13:4-7']), 'trong đoạn');
assert.ok(!refMatches('1 Cô 13:8', ['1 Cô-rinh-tô 13:4-7']));
assert.ok(!refMatches('Giăng 3', ['Giăng 3:16']));
assert.ok(refMatches('Rô-ma 3:23', ['Giăng 3:16', 'Rô-ma 3:23']));

assert.deepEqual(parseBlanks('Ban đầu có [Ngôi Lời], Ngôi Lời ở cùng [Đức Chúa Trời].'), {
  parts: ['Ban đầu có ', null, ', Ngôi Lời ở cùng ', null, '.'],
  blanks: ['Ngôi Lời', 'Đức Chúa Trời'],
});
console.log('quizAnswers.check: OK');
