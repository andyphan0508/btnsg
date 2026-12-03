-- ============================================================
-- BTNSG — Bài viết có chuyên mục (Tin tức / Tĩnh nguyện) + thẻ (tag) kiểu WordPress
-- Chạy sau 0009_posts.sql. An toàn khi chạy lại nhiều lần.
-- Code mới vẫn chạy khi CHƯA chạy file này (Tin tức hiện đủ, Tĩnh nguyện trống) — chạy xong là dùng được ngay.
-- ============================================================

alter table public.posts add column if not exists category text not null default 'tin-tuc';
alter table public.posts add column if not exists tags text[] not null default '{}';
-- Câu Kinh Thánh của bài tĩnh nguyện (VD "Thi Thiên 23:1-3"); Tin tức để trống.
alter table public.posts add column if not exists scripture text not null default '';

alter table public.posts drop constraint if exists posts_category_check;
alter table public.posts add constraint posts_category_check check (category in ('tin-tuc', 'tinh-nguyen'));

create index if not exists posts_category_order on public.posts (category, date desc nulls last, created_at desc);
create index if not exists posts_tags on public.posts using gin (tags); 
