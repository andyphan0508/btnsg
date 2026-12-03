// Chạy: cd apps/dashboard && npx tsx src/screens/Quiz/importText.check.ts
import assert from 'node:assert/strict';
import { IMPORT_GUIDE, parseImport } from './importText';

const guide = parseImport(IMPORT_GUIDE);
assert.deepEqual(guide.errors, []);
assert.equal(guide.count, 5);
assert.equal(guide.rounds.length, 1);
assert.equal(guide.rounds[0].title, 'Vòng 1: Cựu Ước');
const [choice, text, ref, blanks, match] = guide.rounds[0].questions;
assert.equal(choice.type, 'choice');
assert.deepEqual(choice.options, ['Nô-ê', 'Áp-ra-ham', 'Môi-se', '']);
assert.equal(choice.correct, 0);
assert.equal(choice.scripture, 'Sáng Thế Ký 6:14');
assert.deepEqual(text.answers, ['Môi-se', 'Moses']);
assert.equal(ref.type, 'ref');
assert.equal(ref.time, 40);
assert.equal(blanks.type, 'blanks');
assert.equal(blanks.prompt, '');
assert.deepEqual(blanks.distractors, ['Môi-se', 'Thánh Linh']);
assert.equal(match.type, 'match');
assert.equal(match.prompt, 'Nối nhân vật với sách');
assert.equal(match.pairs!.length, 3);

// Kiểu đề hay gặp khi chép từ Word: đánh số, "Đáp án: C", lựa chọn "A)".
const word = parseImport(`Câu 1: Ai bị nuốt vào bụng cá?
A) Giô-na
B) Giô-suê
C) Gióp
Đáp án: a

2. Vua đầu tiên của Y-sơ-ra-ên?
A. Đa-vít
B. Sau-lơ *
Điểm: 2000

# Vòng 2
Ai chối Chúa 3 lần?

Sách cuối Cựu Ước?
@ Xyz 1:1`);
assert.equal(word.count, 2);
assert.equal(word.rounds[0].questions[0].prompt, 'Ai bị nuốt vào bụng cá?');
assert.equal(word.rounds[0].questions[0].correct, 0);
assert.equal(word.rounds[0].questions[1].prompt, 'Vua đầu tiên của Y-sơ-ra-ên?');
assert.equal(word.rounds[0].questions[1].correct, 1);
assert.equal(word.rounds[0].questions[1].points, 2000);
assert.equal(word.rounds[1].title, 'Vòng 2');
assert.equal(word.errors.length, 2);
assert.match(word.errors[0], /dòng 13: chưa có đáp án/);
assert.match(word.errors[1], /địa chỉ Kinh Thánh/);
console.log('importText.check: OK');
