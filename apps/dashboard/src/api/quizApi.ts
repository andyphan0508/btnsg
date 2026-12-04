// Đố Kinh Thánh: bộ đề + kết quả ở Supabase (migration 0015), phòng chơi trực tiếp ở Worker
// (Durable Object QuizRoom — workers/images/src/quiz.js).

import { supabase } from '../lib/supabase';
import { IMAGES_URL } from '../lib/images';
import type { QuestionType, QuizRound, QuizTheme } from '../lib/quizModel';

export * from '../lib/quizModel';

export type QuizSet = {
  id: string;
  title: string;
  description: string;
  rounds: QuizRound[];
  updatedAt: string;
  /** Nhạc & giao diện riêng của bộ đề; null = dùng mặc định (quiz_settings). */
  theme: QuizTheme | null;
};
export type QuizGame = {
  id: string;
  setTitle: string;
  pin: string;
  startedAt: string | null;
  endedAt: string;
  players: number;
  results: {
    // Xếp hạng: câu đúng ↓ → time (tổng ms trả lời, có từ bản v2) ↑ → điểm ↓.
    leaderboard?: { name: string; score: number; correct: number; time?: number }[];
    // Bản cũ (chỉ trắc nghiệm): correct + options + counts. Bản mới: answer + answered/right/partial.
    questions?: {
      type?: QuestionType;
      prompt: string;
      answer?: string;
      answered?: number;
      right?: number;
      partial?: number;
      correct?: number;
      options?: string[];
      counts?: number[];
    }[];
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
    : /quiz_settings|theme/.test(message) && /does not exist|schema cache|column/.test(message)
    ? 'Chưa có chỗ lưu Nhạc & giao diện — cần chạy migration 0016_roles.sql trong Supabase SQL Editor.'
    : message;

type SetRow = { id: string; title: string; description: string; rounds: QuizRound[] | null; updated_at: string; theme?: QuizTheme | null };

const fromSetRow = (row: SetRow): QuizSet => ({
  id: row.id,
  title: row.title,
  description: row.description ?? '',
  rounds: Array.isArray(row.rounds) ? row.rounds : [],
  updatedAt: row.updated_at,
  theme: row.theme ?? null,
});

export const quizApi = {
  listSets: async (): Promise<QuizSet[]> => {
    const { data, error } = await client().from('quiz_sets').select('*').order('updated_at', { ascending: false });
    if (error) throw new Error(explain(error.message));
    return (data as SetRow[]).map(fromSetRow);
  },

  saveSet: async (set: Omit<QuizSet, 'id' | 'updatedAt' | 'theme'> & { id?: string }): Promise<QuizSet> => {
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

  /** Nhạc & giao diện mặc định (1 dòng id = 1). Chưa chạy migration 0016 → {}. */
  getSettings: async (): Promise<QuizTheme> => {
    const { data, error } = await client().from('quiz_settings').select('data').eq('id', 1).maybeSingle();
    if (error) throw new Error(explain(error.message));
    return (data?.data as QuizTheme | undefined) ?? {};
  },

  saveSettings: async (theme: QuizTheme): Promise<void> => {
    const { error } = await client()
      .from('quiz_settings')
      .upsert({ id: 1, data: theme, updated_at: new Date().toISOString() });
    if (error) throw new Error(explain(error.message));
  },

  /** Giao diện riêng cho 1 bộ đề; null = quay về mặc định. */
  saveSetTheme: async (id: string, theme: QuizTheme | null): Promise<void> => {
    const { error } = await client().from('quiz_sets').update({ theme }).eq('id', id);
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
    // Bộ đề có giao diện riêng thì dùng, không thì lấy mặc định; đọc lỗi (chưa chạy 0016) → giao diện gốc.
    const theme = set.theme ?? (await quizApi.getSettings().catch(() => null));
    const response = await fetch(`${QUIZ_URL}/quiz/rooms`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: set.title, setId: set.id, rounds: set.rounds, theme }),
    });
    const payload = (await response.json().catch(() => null)) as { pin?: string; hostKey?: string; error?: string } | null;
    if (!response.ok || !payload?.pin || !payload.hostKey) throw new Error(payload?.error || `Không mở được phòng (HTTP ${response.status}).`);
    localStorage.setItem(`quiz-host-${payload.pin}`, JSON.stringify({ hostKey: payload.hostKey, setId: set.id, title: set.title }));
    return { pin: payload.pin, hostKey: payload.hostKey };
  },
};

