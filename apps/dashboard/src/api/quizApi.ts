// Đố Kinh Thánh: bộ đề + kết quả ở Supabase (migration 0015), phòng chơi trực tiếp ở Worker
// (Durable Object QuizRoom — workers/images/src/quiz.js).

import { supabase } from '../lib/supabase';
import { IMAGES_URL } from '../lib/images';

export type QuizQuestion = {
  prompt: string;
  options: string[];
  correct: number;
  time: number;
  points: number;
  scripture: string;
};
export type QuizRound = { title: string; questions: QuizQuestion[] };
export type QuizSet = {
  id: string;
  title: string;
  description: string;
  rounds: QuizRound[];
  updatedAt: string;
};
export type QuizGame = {
  id: string;
  setTitle: string;
  pin: string;
  startedAt: string | null;
  endedAt: string;
  players: number;
  results: {
    leaderboard?: { name: string; score: number; correct: number }[];
    questions?: { prompt: string; correct: number; options: string[]; counts: number[] }[];
  };
};

/** Worker chứa phòng chơi (cùng Worker kho ảnh). */
export const QUIZ_URL = IMAGES_URL || 'https://btnsg-images.banthanhniensaigon.workers.dev';
export const quizSocketUrl = (pin: string) => `${QUIZ_URL.replace(/^http/, 'ws')}/quiz/ws?pin=${pin}`;

const client = () => {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  return supabase;
};

/** Bảng chưa có (chưa chạy migration 0015) → báo rõ thay vì lỗi khó hiểu. */
const explain = (message: string) =>
  /quiz_(sets|games)/.test(message) && /does not exist|schema cache/.test(message)
    ? 'Chưa có bảng Đố Kinh Thánh — cần chạy migration 0015_quiz.sql trong Supabase SQL Editor.'
    : message;

export const emptyQuestion = (): QuizQuestion => ({ prompt: '', options: ['', '', '', ''], correct: 0, time: 20, points: 1000, scripture: '' });

type SetRow = { id: string; title: string; description: string; rounds: QuizRound[] | null; updated_at: string };

const fromSetRow = (row: SetRow): QuizSet => ({
  id: row.id,
  title: row.title,
  description: row.description ?? '',
  rounds: Array.isArray(row.rounds) ? row.rounds : [],
  updatedAt: row.updated_at,
});

export const quizApi = {
  listSets: async (): Promise<QuizSet[]> => {
    const { data, error } = await client().from('quiz_sets').select('*').order('updated_at', { ascending: false });
    if (error) throw new Error(explain(error.message));
    return (data as SetRow[]).map(fromSetRow);
  },

  saveSet: async (set: Omit<QuizSet, 'id' | 'updatedAt'> & { id?: string }): Promise<QuizSet> => {
    const values = { title: set.title.trim(), description: set.description.trim(), rounds: set.rounds, updated_at: new Date().toISOString() };
    const query = set.id
      ? client().from('quiz_sets').update(values).eq('id', set.id)
      : client().from('quiz_sets').insert(values);
    const { data, error } = await query.select('*').single();
    if (error) throw new Error(explain(error.message));
    return fromSetRow(data as SetRow);
  },

  deleteSet: async (id: string): Promise<void> => {
    const { error } = await client().from('quiz_sets').delete().eq('id', id);
    if (error) throw new Error(explain(error.message));
  },

  listGames: async (): Promise<QuizGame[]> => {
    const { data, error } = await client().from('quiz_games').select('*').order('ended_at', { ascending: false }).limit(30);
    if (error) throw new Error(explain(error.message));
    return (data as Record<string, any>[]).map((row) => ({
      id: row.id,
      setTitle: row.set_title,
      pin: row.pin,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      players: row.players,
      results: row.results ?? {},
    }));
  },

  saveGame: async (game: { setId: string; setTitle: string; pin: string; startedAt: number | null; endedAt: number; results: QuizGame['results'] }) => {
    const { error } = await client()
      .from('quiz_games')
      .insert({
        set_id: game.setId || null,
        set_title: game.setTitle,
        pin: game.pin,
        started_at: game.startedAt ? new Date(game.startedAt).toISOString() : null,
        ended_at: new Date(game.endedAt).toISOString(),
        players: game.results.leaderboard?.length ?? 0,
        results: game.results,
      });
    if (error) throw new Error(explain(error.message));
  },

  deleteGame: async (id: string): Promise<void> => {
    const { error } = await client().from('quiz_games').delete().eq('id', id);
    if (error) throw new Error(explain(error.message));
  },

  /** Mở phòng mới cho bộ đề → mã PIN + khoá host (giữ ở máy host để điều khiển phòng). */
  createRoom: async (set: QuizSet): Promise<{ pin: string; hostKey: string }> => {
    const { data } = await client().auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error('Phiên đăng nhập đã hết — hãy đăng nhập lại.');
    const response = await fetch(`${QUIZ_URL}/quiz/rooms`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: set.title, setId: set.id, rounds: set.rounds }),
    });
    const payload = (await response.json().catch(() => null)) as { pin?: string; hostKey?: string; error?: string } | null;
    if (!response.ok || !payload?.pin || !payload.hostKey) throw new Error(payload?.error || `Không mở được phòng (HTTP ${response.status}).`);
    localStorage.setItem(`quiz-host-${payload.pin}`, JSON.stringify({ hostKey: payload.hostKey, setId: set.id, title: set.title }));
    return { pin: payload.pin, hostKey: payload.hostKey };
  },
};

/** Câu hỏi hợp lệ (giống luật lọc ở Worker): có đề, ≥2 lựa chọn, đáp án đúng trỏ vào lựa chọn có chữ. */
export const isValidQuestion = (q: QuizQuestion) => {
  const filled = q.options.map((o) => o.trim());
  return q.prompt.trim() !== '' && filled.filter(Boolean).length >= 2 && filled[q.correct] !== '';
};

/** Bỏ lựa chọn trống trước khi lưu, giữ đúng đáp án. */
export const compactQuestion = (q: QuizQuestion): QuizQuestion => {
  const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
  return { ...q, prompt: q.prompt.trim(), scripture: q.scripture.trim(), options: kept.map((x) => x.o), correct: Math.max(0, kept.findIndex((x) => x.i === q.correct)) };
};
