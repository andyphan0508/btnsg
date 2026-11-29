-- ============================================================
-- BTNSG — Hộp thư Liên hệ 2 chiều (khách nhắn từ web, Ban trả lời trong dashboard)
--         + số liệu cho trang Tổng quan (dung lượng Supabase, số bài, số tương tác).
-- Chạy sau 0012. An toàn khi chạy lại nhiều lần.
-- Code mới vẫn chạy khi CHƯA chạy file này: form liên hệ gửi email như cũ, trang Tổng quan báo cần chạy migration.
-- ============================================================

-- ---------- Hộp thư liên hệ ----------
-- Mỗi khách = một cuộc trò chuyện. Trình duyệt khách giữ một mã bí mật (localStorage); DB chỉ lưu
-- sha256 của mã đó → đọc lại được cuộc trò chuyện khi quay lại web, không ai đoán được mã của người khác.
create table if not exists public.contact_threads (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  name text not null default '',
  contact text not null default '',            -- SĐT / email / Zalo khách để lại
  status text not null default 'moi',
  unread_admin boolean not null default true,  -- khách vừa nhắn, Ban chưa đọc
  unread_visitor boolean not null default false, -- Ban vừa trả lời, khách chưa xem
  ip_hash text not null default '',            -- chống spam: giới hạn số cuộc mới mỗi giờ / mỗi IP
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.contact_threads drop constraint if exists contact_threads_status_check;
alter table public.contact_threads add constraint contact_threads_status_check
  check (status in ('moi', 'dang-xu-ly', 'xong'));

create index if not exists contact_threads_order on public.contact_threads (last_message_at desc);
create index if not exists contact_threads_ip on public.contact_threads (ip_hash, created_at desc);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.contact_threads (id) on delete cascade,
  sender text not null check (sender in ('visitor', 'admin')),
  body text not null check (char_length(body) between 1 and 4000),
  author text not null default '',             -- tên người trong Ban đã trả lời (chỉ hiện trong dashboard)
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_thread on public.contact_messages (thread_id, created_at);

-- Tin mới → cập nhật thời gian + cờ chưa đọc của cuộc trò chuyện.
create or replace function public.contact_message_after_insert()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.sender = 'visitor' then
    update public.contact_threads
      set last_message_at = new.created_at, unread_admin = true,
          status = case when status = 'xong' then 'moi' else status end
      where id = new.thread_id;
  else
    update public.contact_threads
      set last_message_at = new.created_at, unread_admin = false, unread_visitor = true,
          status = case when status = 'moi' then 'dang-xu-ly' else status end
      where id = new.thread_id;
  end if;
  return new;
end;
$$;

drop trigger if exists contact_messages_after_insert on public.contact_messages;
create trigger contact_messages_after_insert
  after insert on public.contact_messages
  for each row execute function public.contact_message_after_insert();

-- Khách KHÔNG đọc/ghi trực tiếp: landing gọi /api/contact (service role, bỏ qua RLS).
-- Chỉ thành viên dashboard đã duyệt mới xem, trả lời, đổi trạng thái, xoá.
alter table public.contact_threads enable row level security;
alter table public.contact_messages enable row level security;

drop policy if exists "contact_threads_select" on public.contact_threads;
drop policy if exists "contact_threads_update" on public.contact_threads;
drop policy if exists "contact_threads_delete" on public.contact_threads;
create policy "contact_threads_select" on public.contact_threads for select to authenticated using (public.is_approved());
create policy "contact_threads_update" on public.contact_threads for update to authenticated
  using (public.is_approved()) with check (public.is_approved());
create policy "contact_threads_delete" on public.contact_threads for delete to authenticated using (public.is_approved());

drop policy if exists "contact_messages_select" on public.contact_messages;
drop policy if exists "contact_messages_insert" on public.contact_messages;
drop policy if exists "contact_messages_delete" on public.contact_messages;
create policy "contact_messages_select" on public.contact_messages for select to authenticated using (public.is_approved());
create policy "contact_messages_insert" on public.contact_messages for insert to authenticated
  with check (public.is_approved() and sender = 'admin');
create policy "contact_messages_delete" on public.contact_messages for delete to authenticated using (public.is_approved());

-- ---------- Số liệu cho trang Tổng quan ----------
-- Dung lượng DB + Storage (gói Free: DB 500MB, Storage 1GB) và các con số đếm, gói trong 1 lần gọi.
create or replace function public.admin_usage()
returns jsonb
language plpgsql
stable
security definer set search_path = public, storage
as $$
begin
  if not public.is_approved() then
    raise exception 'Chỉ thành viên đã được duyệt mới xem được số liệu.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage', coalesce((
      select jsonb_object_agg(bucket_id, jsonb_build_object('bytes', bytes, 'objects', objects))
      from (
        select bucket_id, sum(coalesce((metadata ->> 'size')::bigint, 0)) as bytes, count(*) as objects
        from storage.objects group by bucket_id
      ) s
    ), '{}'::jsonb),
    'counts', jsonb_build_object(
      'news_published', (select count(*) from public.posts where category = 'tin-tuc' and published),
      'news_draft', (select count(*) from public.posts where category = 'tin-tuc' and not published),
      'devotion_published', (select count(*) from public.posts where category = 'tinh-nguyen' and published),
      'devotion_draft', (select count(*) from public.posts where category = 'tinh-nguyen' and not published),
      'sermons', (select count(*) from public.notes where category = 'bai_giang' and published),
      'moments', (select count(*) from public.moments),
      'push_subscribers', (select count(*) from public.push_subscriptions),
      'push_sent', (select count(*) from public.push_messages),
      'contact_threads', (select count(*) from public.contact_threads),
      'contact_unread', (select count(*) from public.contact_threads where unread_admin),
      'contact_open', (select count(*) from public.contact_threads where status <> 'xong'),
      'contact_messages', (select count(*) from public.contact_messages where sender = 'visitor'),
      'contact_replies', (select count(*) from public.contact_messages where sender = 'admin')
    )
  );
end;
$$;

revoke execute on function public.admin_usage() from public, anon;
grant execute on function public.admin_usage() to authenticated;
