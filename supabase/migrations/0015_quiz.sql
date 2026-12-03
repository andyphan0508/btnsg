-- ============================================================
-- BTNSG — Đố Kinh Thánh trực tiếp (kiểu Quizizz / Kahoot)
-- quiz_sets: bộ câu hỏi soạn trong dashboard (nhiều vòng, mỗi vòng nhiều câu).
-- quiz_games: kết quả mỗi lần chơi (host lưu khi kết thúc).
-- Lúc chơi, phòng chạy trên Cloudflare (Worker btnsg-images, Durable Object QuizRoom) — bảng này chỉ lưu đề và kết quả.
-- Chạy sau 0014. An toàn khi chạy lại nhiều lần.
-- ============================================================

create table if not exists public.quiz_sets (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  -- [{ "title": "Vòng 1", "questions": [{ "prompt", "options": [2..4], "correct": 0, "time": 20, "points": 1000, "scripture": "Giăng 3:16" }] }]
  rounds jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_games (
  id uuid primary key default gen_random_uuid(),
  set_id uuid references public.quiz_sets (id) on delete set null,
  set_title text not null default '',
  pin text not null default '',
  started_at timestamptz,
  ended_at timestamptz not null default now(),
  players integer not null default 0,
  -- { "leaderboard": [{ "name", "score", "correct" }], "questions": [{ "prompt", "correct", "counts": [..] }] }
  results jsonb not null default '{}'::jsonb
);

create index if not exists quiz_games_ended on public.quiz_games (ended_at desc);

alter table public.quiz_sets enable row level security;
alter table public.quiz_games enable row level security;

drop policy if exists "quiz_sets_all" on public.quiz_sets;
create policy "quiz_sets_all" on public.quiz_sets for all to authenticated
  using (public.is_approved()) with check (public.is_approved());

drop policy if exists "quiz_games_all" on public.quiz_games;
create policy "quiz_games_all" on public.quiz_games for all to authenticated
  using (public.is_approved()) with check (public.is_approved());
