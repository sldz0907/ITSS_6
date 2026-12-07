-- Lược đồ mẫu và chính sách RLS cho bảng bài viết trên Supabase.
-- File tham khảo tách riêng để đồng đội đối chiếu khi dựng cơ sở dữ liệu thật.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete restrict,
  topic_id text not null,
  kind text not null default 'Câu hỏi',
  title text not null default '',
  content text not null check (char_length(btrim(content)) > 0),
  attachment jsonb,
  -- Dự phòng cho chức năng ẩn bài viết của quản trị viên
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Xóa mềm: null là đang hiển thị, khác null là đã bị tác giả xóa
  deleted_at timestamptz
);

create index if not exists idx_posts_public_feed
  on public.posts (created_at desc, id desc)
  where deleted_at is null and is_hidden = false;

create index if not exists idx_posts_topic_public
  on public.posts (topic_id, created_at desc)
  where deleted_at is null and is_hidden = false;

create index if not exists idx_posts_author_id
  on public.posts (author_id);

alter table public.posts enable row level security;

-- Công khai các bài chưa xóa mềm và chưa bị ẩn; tác giả vẫn đọc được trạng thái bài của mình
create policy "posts_select_public_or_author"
  on public.posts
  for select
  using (
    (deleted_at is null and is_hidden = false)
    or auth.uid() = author_id
  );

-- Chỉ người dùng đã đăng nhập mới được tạo bài và bắt buộc đứng tên chính mình
create policy "posts_insert_authenticated_owner"
  on public.posts
  for insert
  to authenticated
  with check (
    auth.uid() = author_id
    and deleted_at is null
    and is_hidden = false
  );

-- Chỉ chính tác giả mới được sửa nội dung hoặc cập nhật deleted_at để xóa mềm
create policy "posts_update_owner_only"
  on public.posts
  for update
  to authenticated
  using (
    auth.uid() = author_id
    and deleted_at is null
  )
  with check (
    auth.uid() = author_id
  );

-- Hàm kiểm tra nhanh trạng thái hiển thị bài viết mà không trả về nội dung đã xóa mềm
create or replace function public.get_post_visibility_status(target_post_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted_at timestamptz;
  v_is_hidden boolean;
begin
  select deleted_at, is_hidden
    into v_deleted_at, v_is_hidden
    from public.posts
   where id = target_post_id;

  if not found or v_is_hidden then
    return 'NOT_FOUND';
  end if;

  if v_deleted_at is not null then
    return 'DELETED';
  end if;

  return 'OK';
end;
$$;

grant execute on function public.get_post_visibility_status(uuid) to anon, authenticated;
