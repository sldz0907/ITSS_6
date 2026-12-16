-- Lược đồ PostgreSQL độc lập cho ứng dụng Cùng Học A

create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  display_name text not null check (char_length(btrim(display_name)) >= 2),
  role text not null default 'student' check (role in ('student', 'admin')),
  initials text not null default 'TV',
  color text not null default 'blue',
  created_at timestamptz not null default now()
);

create table if not exists topics (
  id text primary key,
  name text not null,
  short text not null,
  course_code text not null default '',
  color text not null default 'blue',
  description text not null default ''
);

alter table topics add column if not exists course_code text not null default '';

create table if not exists topic_follows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  topic_id text not null references topics (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_topic_follows_user_topic unique (user_id, topic_id)
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users (id) on delete restrict,
  topic_id text not null references topics (id) on delete restrict,
  kind text not null default 'Câu hỏi',
  academic_year text not null default '2025-2026',
  title text not null default '',
  content text not null check (char_length(btrim(content)) > 0),
  source_name text,
  source_url text check (source_url is null or source_url ~* '^https://'),
  attachment jsonb,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table posts add column if not exists academic_year text not null default '2025-2026';

create table if not exists post_likes (
  post_id uuid not null references posts (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts (id) on delete cascade,
  author_id uuid not null references users (id) on delete restrict,
  content text not null check (char_length(btrim(content)) > 0),
  source_name text,
  source_url text check (source_url is null or source_url ~* '^https://'),
  is_accepted boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table comments add column if not exists is_accepted boolean not null default false;

create table if not exists comment_helpful_votes (
  comment_id uuid not null references comments (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  actor_id uuid references users (id) on delete set null,
  post_id uuid references posts (id) on delete cascade,
  comment_id uuid references comments (id) on delete cascade,
  type text not null default 'reply',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts (id) on delete cascade,
  reporter_id uuid not null references users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) > 0),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  constraint uq_post_reports_post_reporter unique (post_id, reporter_id)
);

create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users (id) on delete cascade,
  topic_id text references topics (id) on delete set null,
  title text not null check (char_length(btrim(title)) > 0),
  goal text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans (id) on delete cascade,
  text text not null check (char_length(btrim(text)) > 0),
  due text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists plan_saved_posts (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans (id) on delete cascade,
  post_id uuid not null references posts (id) on delete cascade,
  title text not null default '',
  topic_id text not null default '',
  source_name text,
  source_url text,
  personal_note text not null default '',
  saved_at timestamptz not null default now(),
  constraint uq_plan_saved_posts_plan_post unique (plan_id, post_id)
);

alter table plan_saved_posts add column if not exists personal_note text not null default '';

create index if not exists idx_posts_public_feed
  on posts (created_at desc, id desc)
  where deleted_at is null and is_hidden = false;

create index if not exists idx_posts_topic_public
  on posts (topic_id, created_at desc)
  where deleted_at is null and is_hidden = false;

create index if not exists idx_posts_author_id
  on posts (author_id);

create index if not exists idx_comments_post_public
  on comments (post_id, created_at asc)
  where deleted_at is null;

create index if not exists idx_plans_owner_id
  on plans (owner_id, updated_at desc);

create index if not exists idx_notifications_user_unread
  on notifications (user_id, is_read, created_at desc);
