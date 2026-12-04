// Dạng câu hỏi Đố Kinh Thánh + kiểm tra/gọn dữ liệu (hàm thuần — dùng được trong file .check.ts).
import { answerKey, parseBibleRef, parseBlanks } from '@btnsg/shared';

/** choice: trắc nghiệm · text: gõ đáp án · ref: ghi địa chỉ Kinh Thánh · blanks: kéo chữ vào ô trống · match: nối 2 cột */
export type QuestionType = 'choice' | 'text' | 'ref' | 'blanks' | 'match';
export type QuizPair = { left: string; right: string };
export type QuizQuestion = {
  type?: QuestionType; // thiếu = 'choice' (bộ đề soạn trước khi có nhiều dạng)
  prompt: string;
  /** Ảnh minh hoạ (key kho ảnh site/<uuid>.webp), dạng câu nào cũng thêm được. */
  image?: string;
  time: number;
  points: number;
  scripture: string;
  options: string[];
  correct: number;
  /** text / ref: các cách ghi được chấp nhận. */
  answers?: string[];
  /** blanks: câu có [chữ cần điền]. */
  sentence?: string;
  /** blanks: chữ gây nhiễu thêm vào hàng chữ để kéo. */
  distractors?: string[];
  pairs?: QuizPair[];
};
export type QuizRound = { title: string; questions: QuizQuestion[] };

export const emptyQuestion = (type: QuestionType = 'choice'): QuizQuestion => ({
  type,
  prompt: '',
  image: '',
  time: type === 'choice' ? 20 : 30,
  points: 1000,
  scripture: '',
  options: ['', '', '', ''],
  correct: 0,
  answers: [''],
  sentence: '',
  distractors: [],
  pairs: [
    { left: '', right: '' },
    { left: '', right: '' },
    { left: '', right: '' },
  ],
});

const clean = (list: string[] | undefined) => (list ?? []).map((x) => x.trim()).filter(Boolean);
const fullPairs = (q: QuizQuestion) => (q.pairs ?? []).filter((p) => p.left.trim() && p.right.trim());

/** Câu hỏi hợp lệ — cùng luật lọc với Worker (normalizeQuestion trong workers/images/src/quiz.js). */
export const isValidQuestion = (q: QuizQuestion) => {
  const type = q.type ?? 'choice';
  if (type === 'choice') {
    const filled = q.options.map((o) => o.trim());
    return q.prompt.trim() !== '' && filled.filter(Boolean).length >= 2 && filled[q.correct] !== '';
  }
  if (type === 'text') return q.prompt.trim() !== '' && clean(q.answers).some((a) => answerKey(a));
  if (type === 'ref') return q.prompt.trim() !== '' && clean(q.answers).some((a) => parseBibleRef(a));
  if (type === 'blanks') return parseBlanks(q.sentence ?? '').blanks.length > 0;
  return fullPairs(q).length >= 2;
};

/** Gọn lại trước khi lưu: chỉ giữ trường của đúng dạng câu, bỏ ô trống, giữ đúng đáp án. */
export const compactQuestion = (q: QuizQuestion): QuizQuestion => {
  const type = q.type ?? 'choice';
  const base = { type, prompt: q.prompt.trim(), image: q.image || '', time: q.time, points: q.points, scripture: q.scripture.trim() };
  if (type === 'choice') {
    const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
    return { ...base, options: kept.map((x) => x.o), correct: Math.max(0, kept.findIndex((x) => x.i === q.correct)) };
  }
  const empty = { options: [], correct: 0 };
  if (type === 'text' || type === 'ref') return { ...base, ...empty, answers: clean(q.answers) };
  if (type === 'blanks') return { ...base, ...empty, sentence: (q.sentence ?? '').trim(), distractors: clean(q.distractors) };
  return { ...base, ...empty, pairs: fullPairs(q).map((p) => ({ left: p.left.trim(), right: p.right.trim() })) };
};

/** Bộ đề đã lưu → dạng soạn (đủ mọi trường, 4 ô lựa chọn) để đổi dạng câu không mất dữ liệu. */
export const expandQuestion = (q: QuizQuestion): QuizQuestion => {
  const blank = emptyQuestion(q.type ?? 'choice');
  return {
    ...blank,
    ...q,
    options: [...(q.options ?? []), '', '', '', ''].slice(0, 4),
    answers: q.answers?.length ? q.answers : blank.answers,
    pairs: q.pairs?.length ? q.pairs : blank.pairs,
  };
};

/* ---------- Nhạc & giao diện màn chiếu (quiz_settings mặc định / quiz_sets.theme riêng từng bộ) ---------- */
/** Key kho: nhạc audio/<uuid>.mp3…, ảnh nền site/<uuid>.webp. Máy chủ phòng kiểm lại trước khi dùng. */
export type QuizMusic = { lobby?: string; question?: string; podium?: string; volume?: number };
export type QuizResultsOpts = { title?: string; showTime?: boolean; showScore?: boolean; listCount?: number };
export type QuizTheme = {
  accent?: string;
  background?: string;
  /** Độ tối phủ lên ảnh nền 0..0.9 — chữ trắng vẫn đọc rõ. */
  dim?: number;
  music?: QuizMusic;
  results?: QuizResultsOpts;
};
export const DEFAULT_ACCENT = '#f5c77a';
export const MUSIC_SLOTS = [
  { key: 'lobby', label: 'Phòng chờ', hint: 'Lúc mọi người quét mã vào phòng' },
  { key: 'question', label: 'Trong lúc chơi', hint: 'Câu hỏi, công bố đáp án, bảng điểm vòng' },
  { key: 'podium', label: 'Bục vinh quang', hint: 'Khi công bố top 3' },
] as const;
/** Tuỳ chọn kết quả đã điền mặc định. */
export const resultsOf = (theme?: QuizTheme | null) => ({
  title: theme?.results?.title?.trim() || 'Kết quả chung cuộc',
  showTime: theme?.results?.showTime !== false,
  showScore: Boolean(theme?.results?.showScore),
  listCount: Math.min(10, Math.max(3, theme?.results?.listCount ?? 8)),
});
