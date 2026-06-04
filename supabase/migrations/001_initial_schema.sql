-- Enums
create type user_role as enum ('student', 'parent', 'admin');
create type subject as enum ('math', 'reading', 'science', 'writing');
create type question_type as enum ('multiple-choice', 'fill-in', 'drag-drop', 'true-false');

-- Users (extends Supabase auth.users)
create table public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  name        text not null,
  role        user_role not null default 'student',
  created_at  timestamptz not null default now()
);

-- Subject level tracking (one row per user per subject)
create table public.subject_levels (
  user_id     uuid not null references public.users (id) on delete cascade,
  subject     subject not null,
  level       integer not null default 1,
  xp          integer not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (user_id, subject)
);

-- Question bank
create table public.questions (
  id           uuid primary key default gen_random_uuid(),
  subject      subject not null,
  level        integer not null,
  type         question_type not null,
  prompt       text not null,
  options      text[],
  answer       text not null,
  explanation  text,
  created_at   timestamptz not null default now()
);

-- Game sessions
create table public.game_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  subject     subject not null,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz
);

-- Per-question results within a session
create table public.session_questions (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.game_sessions (id) on delete cascade,
  question_id  uuid not null references public.questions (id),
  answer       text,
  correct      boolean,
  answered_at  timestamptz
);

-- Indexes
create index on public.subject_levels (user_id);
create index on public.questions (subject, level);
create index on public.game_sessions (user_id, subject);
create index on public.session_questions (session_id);

-- Auto-update subject_levels.updated_at
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger subject_levels_updated_at
  before update on public.subject_levels
  for each row execute function update_updated_at();

-- Row Level Security
alter table public.users enable row level security;
alter table public.subject_levels enable row level security;
alter table public.game_sessions enable row level security;
alter table public.session_questions enable row level security;
alter table public.questions enable row level security;

-- Users: read/update own row only
create policy "users: own row" on public.users
  for all using (auth.uid() = id);

-- Subject levels: own rows only
create policy "subject_levels: own rows" on public.subject_levels
  for all using (auth.uid() = user_id);

-- Game sessions: own rows only
create policy "game_sessions: own rows" on public.game_sessions
  for all using (auth.uid() = user_id);

-- Session questions: via own sessions
create policy "session_questions: own sessions" on public.session_questions
  for all using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and gs.user_id = auth.uid()
    )
  );

-- Questions: readable by all authenticated users
create policy "questions: read by authenticated" on public.questions
  for select using (auth.role() = 'authenticated');

-- Auto-create user row on signup
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
