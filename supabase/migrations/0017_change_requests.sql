-- ============================================================
-- BTNSG — Các ban gửi thay đổi, Trưởng ban duyệt
--   admin       : Trưởng ban — sửa thẳng + duyệt / trả lại thay đổi của các ban
--   bdh         : Ban Điều Hành — mọi mục (trừ Tài khoản), thay đổi nội dung chờ duyệt
--   linhvu      : Ban Linh vụ — Tin tức + Tĩnh nguyện, chờ duyệt
--   truyenthong : Ban Truyền thông — như Linh vụ + Ảnh + Video, chờ duyệt
--   quiz        : Ban Đố Kinh Thánh — chỉ Đố Kinh Thánh, lưu thẳng (không qua duyệt)
-- Vai trò "writer" cũ gộp vào linhvu. Chạy SAU 0016. An toàn khi chạy lại nhiều lần.
-- ============================================================

-- ---------- Vai trò ----------
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'linhvu' where role = 'writer';
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'bdh', 'linhvu', 'truyenthong', 'quiz'));
alter table public.profiles alter column role set default 'linhvu';

-- ---------- Hàm kiểm tra quyền ----------
-- is_approved(): Trưởng ban + BĐH — hộp thư, số liệu, nội bộ, đọc mọi nội dung (mọi policy cũ dùng hàm này).
create or replace function public.is_approved()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approved = true and role in ('admin', 'bdh')
  );
$$;

-- Các ban được soạn nội dung web (gửi thay đổi chờ duyệt).
create or replace function public.is_editor()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approved = true and role in ('admin', 'bdh', 'linhvu', 'truyenthong')
  );
$$;

-- Ban nào được gửi thay đổi cho bảng nào. site_content: Truyền thông chỉ được mục "videos".
create or replace function public.can_request(tbl text, payload jsonb)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approved = true and role = any (
      case
        when tbl = 'posts' then array['admin', 'bdh', 'linhvu', 'truyenthong']
        when tbl = 'moments' then array['admin', 'bdh', 'truyenthong']
        when tbl = 'site_content' and payload ? 'videos'
          and (select count(*) from jsonb_object_keys(payload)) = 1 then array['admin', 'bdh', 'truyenthong']
        else array['admin', 'bdh']
      end
    )
  );
$$;

grant execute on function public.is_editor(), public.can_request(text, jsonb) to authenticated;

-- ---------- Hàng chờ duyệt ----------
create table if not exists public.change_requests (
  id uuid primary key default gen_random_uuid(),
  table_name text not null check (table_name in ('posts', 'moments', 'notes', 'programs', 'site_content', 'push')),
  -- insert/update/delete: ghi vào bảng; send: gửi thông báo đẩy
  op text not null check (op in ('insert', 'update', 'delete', 'send')),
  row_id text not null default '',          -- id dòng (site_content: rỗng — payload là { key: value })
  payload jsonb not null default '{}'::jsonb, -- dòng/cột sẽ ghi khi duyệt
  before jsonb,                               -- dòng lúc gửi (để so sánh)
  summary text not null default '',
  status text not null default 'pending' check (status in ('pending', 'returned', 'approved')),
  review_note text not null default '',
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default '',
  reviewed_by text not null default '',
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists change_requests_open on public.change_requests (status, created_at desc);
drop trigger if exists change_requests_updated_at on public.change_requests;
create trigger change_requests_updated_at before update on public.change_requests
for each row execute function public.set_updated_at();

alter table public.change_requests enable row level security;
drop policy if exists "change_requests_select" on public.change_requests;
drop policy if exists "change_requests_insert" on public.change_requests;
drop policy if exists "change_requests_update_own" on public.change_requests;
drop policy if exists "change_requests_delete_own" on public.change_requests;
drop policy if exists "change_requests_admin" on public.change_requests;
-- BĐH đọc được hết để công cụ "dọn file mồ côi" không xoá ảnh của thay đổi chưa duyệt.
create policy "change_requests_select" on public.change_requests for select to authenticated
  using (author_id = auth.uid() or public.is_approved());
create policy "change_requests_insert" on public.change_requests for insert to authenticated
  with check (author_id = auth.uid() and status = 'pending' and public.can_request(table_name, payload));
-- Người gửi sửa lại & gửi lại (về "pending"), không tự duyệt được.
create policy "change_requests_update_own" on public.change_requests for update to authenticated
  using (author_id = auth.uid() and status <> 'approved')
  with check (author_id = auth.uid() and status = 'pending' and public.can_request(table_name, payload));
create policy "change_requests_delete_own" on public.change_requests for delete to authenticated
  using (author_id = auth.uid() and status <> 'approved');
create policy "change_requests_admin" on public.change_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Nội dung web: chỉ Trưởng ban ghi thẳng ----------
-- Các ban khác gửi vào change_requests; Trưởng ban bấm Duyệt thì dashboard ghi giúp.
drop policy if exists "posts_select" on public.posts;
drop policy if exists "posts_insert" on public.posts;
drop policy if exists "posts_update" on public.posts;
drop policy if exists "posts_delete" on public.posts;
create policy "posts_select" on public.posts for select to authenticated using (published or public.is_editor());
create policy "posts_insert" on public.posts for insert to authenticated with check (public.is_admin());
create policy "posts_update" on public.posts for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "posts_delete" on public.posts for delete to authenticated using (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['moments', 'notes', 'programs', 'site_content'] loop
    execute format('drop policy if exists "%s_insert" on public.%I', t, t);
    execute format('drop policy if exists "%s_update" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete" on public.%I', t, t);
    execute format('create policy "%s_insert" on public.%I for insert to authenticated with check (public.is_admin())', t, t);
    execute format('create policy "%s_update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t, t);
    execute format('create policy "%s_delete" on public.%I for delete to authenticated using (public.is_admin())', t, t);
  end loop;
end $$;

-- Luồng "người viết gửi bài" cũ (posts.pending) đã thay bằng hàng chờ duyệt — xoá nhãn cũ còn sót.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'posts' and column_name = 'pending') then
    update public.posts set pending = false, review_note = '' where pending or review_note <> '';
  end if;
end $$;

-- ---------- Kiểm tra sau khi chạy ----------
-- select role, approved, count(*) from public.profiles group by 1, 2 order by 1;
