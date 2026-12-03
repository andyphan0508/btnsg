// Dán văn bản → câu hỏi. Mỗi câu cách nhau 1 dòng trống. Cách ghi (xem IMPORT_GUIDE):
//   # Vòng 2: Tân Ước            → bắt đầu vòng mới
//   Câu hỏi…                     → dòng chữ thường (bỏ "Câu 1:", "1." ở đầu)
//   A. … / B) … / - …            → lựa chọn; đánh * trước/sau lựa chọn đúng, hoặc dòng "Đáp án: B"
//   = Môi-se | Moses             → gõ đáp án (các cách ghi cách nhau |)
//   @ Giăng 3:16                 → ghi địa chỉ Kinh Thánh
//   Ban đầu có [Ngôi Lời]…       → kéo chữ vào ô trống; "~ chữ nhiễu, chữ nhiễu"
//   Môi-se -> Xuất Ê-díp-tô Ký    → nối 2 cột (mỗi cặp 1 dòng, dùng -> hoặc => hoặc →)
//   > Sáng Thế Ký 6:14           → câu Kinh Thánh hiện khi công bố
//   Thời gian: 30 · Điểm: 2000   → tuỳ chọn
import { emptyQuestion, isValidQuestion, type QuestionType, type QuizQuestion, type QuizRound } from '../../lib/quizModel';

export const IMPORT_GUIDE = `# Vòng 1: Cựu Ước
Ai là người đóng tàu?
*A. Nô-ê
B. Áp-ra-ham
C. Môi-se
> Sáng Thế Ký 6:14

Ai dẫn dân Y-sơ-ra-ên ra khỏi Ai Cập?
= Môi-se | Moses

"Vì Đức Chúa Trời yêu thương thế gian…" ở đâu?
@ Giăng 3:16
Thời gian: 40

Ban đầu có [Ngôi Lời], Ngôi Lời ở cùng [Đức Chúa Trời].
~ Môi-se, Thánh Linh

Nối nhân vật với sách
Môi-se -> Xuất Ê-díp-tô Ký
Đa-vít -> Thi Thiên
Phao-lô -> Rô-ma`;

export type ImportResult = { rounds: QuizRound[]; count: number; errors: string[] };

const OPTION_RE = /^(\*)?\s*(?:([A-Da-d])[.)]|[-•])\s+(.+?)\s*(\*|\(\s*đúng\s*\))?$/i;
const PAIR_RE = /^(.+?)\s*(?:->|=>|→)\s*(.+)$/;
const ANSWER_LETTER_RE = /^(?:đáp án|đa|answer)\s*[:：]\s*([A-Da-d])\b/i;
const TIME_RE = /^(?:thời gian|tg|time)\s*[:：]\s*(\d+)/i;
const POINTS_RE = /^(?:điểm|points)\s*[:：]\s*(\d+)/i;
const NUMBER_PREFIX = /^(?:câu\s*\d+\s*[:.)-]?|\d+\s*[.)]|\d+\s*[:-])\s*/i;
const splitList = (text: string, sep: RegExp) => text.split(sep).map((x) => x.trim()).filter(Boolean);

function parseBlock(lines: { n: number; text: string }[], errors: string[]): QuizQuestion | null {
  const prompt: string[] = [];
  const options: string[] = [];
  let correct = -1;
  let answers: string[] | null = null;
  let refs: string[] | null = null;
  let distractors: string[] = [];
  const pairs: { left: string; right: string }[] = [];
  let scripture = '';
  let time = 0;
  let points = 1000;

  for (const { text } of lines) {
    let m: RegExpMatchArray | null;
    if (text.startsWith('=')) answers = [...(answers ?? []), ...splitList(text.slice(1), /\|/)];
    else if (text.startsWith('@')) refs = [...(refs ?? []), ...splitList(text.slice(1), /\||;/)];
    else if (text.startsWith('~')) distractors = [...distractors, ...splitList(text.slice(1), /[,|]/)];
    else if (text.startsWith('>')) scripture = text.slice(1).trim();
    else if ((m = text.match(ANSWER_LETTER_RE))) correct = m[1].toUpperCase().charCodeAt(0) - 65;
    else if ((m = text.match(TIME_RE))) time = Number(m[1]);
    else if ((m = text.match(POINTS_RE))) points = Number(m[1]);
    else if ((m = text.match(OPTION_RE)) && prompt.length) {
      if (m[1] || m[4]) correct = options.length;
      options.push(m[3]);
    } else if ((m = text.match(PAIR_RE)) && prompt.length + pairs.length > 0) pairs.push({ left: m[1].trim(), right: m[2].trim() });
    else prompt.push(prompt.length ? text : text.replace(NUMBER_PREFIX, ''));
  }

  const where = `Câu ở dòng ${lines[0].n}`;
  let type: QuestionType;
  const promptText = prompt.join(' ').trim();
  if (options.length) type = 'choice';
  else if (refs) type = 'ref';
  else if (answers) type = 'text';
  else if (pairs.length) type = 'match';
  else if (/\[[^\]]+\]/.test(promptText)) type = 'blanks';
  else {
    errors.push(`${where}: chưa có đáp án (A./B., =, @, [ ], hoặc ->).`);
    return null;
  }

  const q: QuizQuestion = { ...emptyQuestion(type), prompt: promptText, scripture, points };
  if (time) q.time = Math.min(180, Math.max(5, time));
  if (type === 'choice') {
    if (options.length > 4) errors.push(`${where}: chỉ lấy 4 lựa chọn đầu.`);
    q.options = [...options, '', '', '', ''].slice(0, 4);
    if (correct < 0 || correct >= Math.min(4, options.length)) {
      errors.push(`${where}: chưa đánh dấu đáp án đúng (thêm * trước lựa chọn, hoặc dòng "Đáp án: B").`);
      return null;
    }
    q.correct = correct;
  } else if (type === 'text') q.answers = answers!;
  else if (type === 'ref') q.answers = refs!;
  else if (type === 'match') {
    q.pairs = pairs.slice(0, 8);
    if (pairs.length > 8) errors.push(`${where}: chỉ lấy 8 cặp đầu.`);
  } else {
    // Dòng có [ ] là câu cần điền; các dòng khác (nếu có) là lời dặn.
    const sentenceLines = prompt.filter((l) => /\[[^\]]+\]/.test(l));
    q.sentence = sentenceLines.join(' ');
    q.prompt = prompt.filter((l) => !/\[[^\]]+\]/.test(l)).join(' ');
    q.distractors = distractors;
  }
  if (!isValidQuestion(q)) {
    errors.push(type === 'ref' ? `${where}: không đọc được địa chỉ Kinh Thánh "${refs!.join(' | ')}".` : `${where}: thiếu nội dung câu hỏi.`);
    return null;
  }
  return q;
}

/** Đọc cả đoạn văn bản. Chưa có "# Vòng" thì mọi câu vào 1 vòng không tên (thêm vào vòng cuối khi nhập). */
export function parseImport(text: string): ImportResult {
  const rounds: QuizRound[] = [];
  const errors: string[] = [];
  let block: { n: number; text: string }[] = [];
  let count = 0;
  const current = () => {
    if (!rounds.length) rounds.push({ title: '', questions: [] });
    return rounds[rounds.length - 1];
  };
  const flush = () => {
    if (!block.length) return;
    const q = parseBlock(block, errors);
    if (q) {
      current().questions.push(q);
      count++;
    }
    block = [];
  };
  text.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return flush();
    const heading = line.match(/^#+\s*(.*)$/);
    if (heading) {
      flush();
      rounds.push({ title: heading[1].trim(), questions: [] });
      return;
    }
    block.push({ n: i + 1, text: line });
  });
  flush();
  return { rounds: rounds.filter((r) => r.questions.length || r.title), count, errors };
}
