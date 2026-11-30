-- ============================================================
-- BTNSG — Thống kê truy cập website (tự làm, không cookie, không lưu IP)
-- Mỗi dòng = một lần xem một trang. Trình duyệt gửi khi rời trang / ẩn tab (sendBeacon) kèm thời gian
-- thực sự nhìn trang; gửi lại nhiều lần cho cùng view_id thì giữ thời gian lớn nhất (upsert).
-- Chạy sau 0013. An toàn khi chạy lại nhiều lần. Chưa chạy thì /api/track trả 503 và web vẫn chạy bình thường.
-- ============================================================

create table if not exists public.page_views (
  view_id uuid primary key,                 -- do trình duyệt sinh cho mỗi lần xem trang
  session_id uuid not null,                 -- một lượt truy cập (sessionStorage của tab), không theo dõi qua ngày
  path text not null check (char_length(path) between 1 and 300),
  referrer_host text not null default '',   -- trang dẫn tới (chỉ tên miền, VD facebook.com), '' = vào thẳng
  device text not null default 'desktop' check (device in ('mobile', 'tablet', 'desktop')),
  lang text not null default 'vi' check (lang in ('vi', 'en')),
  duration_ms integer not null default 0 check (duration_ms between 0 and 7200000), -- tối đa 2 giờ
  started_at timestamptz not null default now()
);

create index if not exists page_views_started on public.page_views (started_at desc);
create index if not exists page_views_session on public.page_views (session_id, started_at);

-- Khách không đọc/ghi trực tiếp: landing gọi /api/track (service role). Chỉ thành viên đã duyệt xem số liệu.
alter table public.page_views enable row level security;
drop policy if exists "page_views_select" on public.page_views;
create policy "page_views_select" on public.page_views for select to authenticated using (public.is_approved());

-- ---------- Số liệu tổng hợp cho dashboard ----------
-- days = số ngày gần nhất (1..365). Ngày tính theo giờ Việt Nam.
-- Thoát (bounce) = lượt truy cập chỉ xem 1 trang. Rời trang (exit) = trang cuối cùng của lượt truy cập.
create or replace function public.analytics_summary(days integer default 30)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  span integer := greatest(1, least(coalesce(days, 30), 365));
  since timestamptz := now() - interval '1 day' * span;
begin
  if not public.is_approved() then
    raise exception 'Chỉ thành viên đã được duyệt mới xem được số liệu.' using errcode = '42501';
  end if;
  return (
    with v as (
      select *,
        row_number() over (partition by session_id order by started_at desc) = 1 as is_exit,
        count(*) over (partition by session_id) as session_views
      from public.page_views where started_at >= since
    ),
    s as (
      select session_id, min(started_at) as started_at, count(*) as views, sum(duration_ms) as ms,
        (array_agg(referrer_host order by started_at))[1] as referrer_host,
        (array_agg(device order by started_at))[1] as device
      from v group by session_id
    )
    select jsonb_build_object(
      'days', span,
      'totals', (select jsonb_build_object(
          'views', (select count(*) from v),
          'sessions', count(*),
          'avg_session_sec', coalesce(round(avg(ms) / 1000.0), 0),
          'avg_view_sec', coalesce((select round(avg(duration_ms) / 1000.0) from v), 0),
          'bounce_rate', coalesce(round(100.0 * count(*) filter (where views = 1) / nullif(count(*), 0), 1), 0)
        ) from s),
      'daily', coalesce((select jsonb_agg(d order by d.day) from (
          select (started_at at time zone 'Asia/Ho_Chi_Minh')::date as day, count(*) as views, count(distinct session_id) as sessions
          from v group by 1) d), '[]'::jsonb),
      'pages', coalesce((select jsonb_agg(p order by p.views desc) from (
          select path, count(*) as views,
            round(avg(duration_ms) / 1000.0) as avg_sec,
            count(*) filter (where is_exit) as exits,
            round(100.0 * count(*) filter (where is_exit) / count(*), 1) as exit_rate,
            count(*) filter (where session_views = 1) as bounces
          from v group by path order by count(*) desc limit 50) p), '[]'::jsonb),
      'leave_buckets', coalesce((select jsonb_agg(b order by b.ord) from (
          select case
              when duration_ms < 10000 then 1 when duration_ms < 30000 then 2 when duration_ms < 60000 then 3
              when duration_ms < 180000 then 4 else 5 end as ord,
            count(*) as views
          from v group by 1) b), '[]'::jsonb),
      'referrers', coalesce((select jsonb_agg(r order by r.sessions desc) from (
          select referrer_host as host, count(*) as sessions from s group by 1 order by 2 desc limit 15) r), '[]'::jsonb),
      'devices', coalesce((select jsonb_agg(d order by d.sessions desc) from (
          select device, count(*) as sessions from s group by 1) d), '[]'::jsonb)
    )
  );
end;
$$;

revoke execute on function public.analytics_summary(integer) from public, anon;
grant execute on function public.analytics_summary(integer) to authenticated;

-- Giữ 13 tháng gần nhất (~vài chục MB với web cỡ này). Worker R2 gọi hàm này mỗi 6 giờ (kèm việc giữ Supabase thức).
create or replace function public.analytics_prune()
returns void
language sql
security definer set search_path = public
as $$
  delete from public.page_views where started_at < now() - interval '13 months';
$$;

revoke execute on function public.analytics_prune() from public;
grant execute on function public.analytics_prune() to anon, authenticated;
