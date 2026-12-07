-- ============================================================
-- BTNSG — Phân quyền theo ban
-- ĐÃ ĐƯỢC 0017 THAY THẾ một phần: chạy 0016 rồi 0017. ĐỪNG chạy lại 0016 sau khi đã chạy 0017
-- (sẽ trả lại vai trò writer, quyền ghi thẳng bài viết và is_approved cũ).
--   admin  : Admin tổng — mọi thứ, kể cả Tài khoản
--   bdh    : Ban Điều Hành — như trước (mọi thứ trừ Tài khoản)
--   linhvu : Ban Linh vụ — đăng bài, nội dung, sửa trang web, duyệt bài, tin nhắn, số liệu
--   quiz   : Ban Đố Kinh Thánh — chỉ Đố Kinh Thánh (bộ đề, kết quả, nhạc & giao diện)
--   writer : Người viết bài — chỉ đăng Tin tức; bài chờ Linh vụ/Admin duyệt mới lên web
-- Chạy sau 0015. An toàn khi chạy lại nhiều lần.
-- ============================================================

-- ---------- Vai trò ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'bdh', 'linhvu', 'quiz', 'writer'));
-- Tài khoản tự đăng ký (Admin duyệt) mặc định chỉ được viết bài — trước đây mặc định là BĐH (toàn quyền nội dung).
alter table public.profiles alter column role set default 'writer';

-- ---------- Hàm kiểm tra quyền ----------
-- is_approved() giờ nghĩa là "được sửa nội dung" (admin, bdh, linhvu). Mọi policy nội dung cũ
-- (bài, ảnh, bài giảng, chương trình, trang web, tin nhắn, số liệu, thông báo) tự theo định nghĩa mới.
create or replace function public.is_approved()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approved = true and role in ('admin', 'bdh', 'linhvu')
  );
$$;

-- Thành viên đã duyệt, vai trò nào cũng được (Worker kho ảnh dùng để cho tải ảnh/nhạc lên).
create or replace function public.is_member()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and approved = true);
$$;

-- Được dùng Đố Kinh Thánh (soạn đề, mở phòng, xem kết quả, nhạc & giao diện).
create or replace function public.can_quiz()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approved = true and role in ('admin', 'bdh', 'quiz')
  );
$$;

-- Người viết bài đã duyệt.
create or replace function public.is_writer()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and approved = true and role = 'writer');
$$;

grant execute on function public.is_member(), public.can_quiz(), public.is_writer() to authenticated;

-- ---------- Bài viết: người viết + duyệt bài ----------
alter table public.posts add column if not exists author_id uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.posts add column if not exists author_name text not null default '';
alter table public.posts add column if not exists pending boolean not null default false; -- chờ duyệt
alter table public.posts add column if not exists review_note text not null default '';   -- lý do trả lại
create index if not exists posts_pending on public.posts (pending) where pending;

drop policy if exists "posts_select" on public.posts;
drop policy if exists "posts_insert" on public.posts;
drop policy if exists "posts_update" on public.posts;
drop policy if exists "posts_delete" on public.posts;

create policy "posts_select" on public.posts for select to authenticated
  using (published or public.is_approved() or author_id = auth.uid());
-- Người viết chỉ tạo Tin tức của chính mình, chưa công khai (Linh vụ/Admin bấm Đăng mới lên web).
create policy "posts_insert" on public.posts for insert to authenticated
  with check (
    public.is_approved()
    or (public.is_writer() and author_id = auth.uid() and published = false and category = 'tin-tuc')
  );
-- Người viết sửa/xoá bài của mình khi bài chưa lên web.
create policy "posts_update" on public.posts for update to authenticated
  using (public.is_approved() or (public.is_writer() and author_id = auth.uid() and published = false))
  with check (
    public.is_approved()
    or (public.is_writer() and author_id = auth.uid() and published = false and category = 'tin-tuc')
  );
create policy "posts_delete" on public.posts for delete to authenticated
  using (public.is_approved() or (public.is_writer() and author_id = auth.uid() and published = false));

-- ---------- Đố Kinh Thánh ----------
-- Ban nội dung (Linh vụ…) chỉ được ĐỌC bộ đề & cài đặt: công cụ "dọn file mồ côi" cần thấy ảnh/nhạc Đố KT
-- đang dùng, nếu không sẽ tưởng là file thừa và xoá mất.
drop policy if exists "quiz_sets_all" on public.quiz_sets;
drop policy if exists "quiz_sets_read" on public.quiz_sets;
drop policy if exists "quiz_sets_write" on public.quiz_sets;
create policy "quiz_sets_read" on public.quiz_sets for select to authenticated
  using (public.can_quiz() or public.is_approved());
create policy "quiz_sets_write" on public.quiz_sets for all to authenticated
  using (public.can_quiz()) with check (public.can_quiz());

drop policy if exists "quiz_games_all" on public.quiz_games;
create policy "quiz_games_all" on public.quiz_games for all to authenticated
  using (public.can_quiz()) with check (public.can_quiz());

-- Giao diện riêng cho từng bộ đề (null = dùng mặc định).
alter table public.quiz_sets add column if not exists theme jsonb;

-- Nhạc & giao diện mặc định của Đố Kinh Thánh (1 dòng, id = 1).
create table if not exists public.quiz_settings (
  id int primary key default 1 check (id = 1),
  -- { "accent": "#e8a33d", "background": "site/<uuid>.webp", "dim": 0.6,
  --   "music": { "lobby": "audio/<uuid>.mp3", "question": "...", "podium": "...", "volume": 0.6 },
  --   "results": { "title": "Kết quả chung cuộc", "showTime": true, "showScore": false, "listCount": 5 } }
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.quiz_settings enable row level security;
drop policy if exists "quiz_settings_all" on public.quiz_settings;
drop policy if exists "quiz_settings_read" on public.quiz_settings;
drop policy if exists "quiz_settings_write" on public.quiz_settings;
create policy "quiz_settings_read" on public.quiz_settings for select to authenticated
  using (public.can_quiz() or public.is_approved());
create policy "quiz_settings_write" on public.quiz_settings for all to authenticated
  using (public.can_quiz()) with check (public.can_quiz());
insert into public.quiz_settings (id) values (1) on conflict (id) do nothing;

-- ---------- Kiểm tra sau khi chạy ----------
-- select role, approved, count(*) from public.profiles group by 1, 2 order by 1;
-- → các tài khoản 'bdh' cũ vẫn giữ nguyên quyền; đổi vai trò ở dashboard → Tài khoản.
