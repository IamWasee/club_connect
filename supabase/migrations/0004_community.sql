-- Turns the pages from profiles into community hubs.
--
-- Four additions, all backfilled so an existing project keeps working:
--
--   posts     pinned, tags, and an optional poll
--   polls     one vote per person per post, in its own table
--   events    can belong to a club, and record when they were created
--   members   record when someone joined, so a club can show its own history
--   resources per-club links and documents
--
-- Polls stand in for comments and replies, which this app deliberately does
-- not have: a reaction says how you feel, a poll asks a question back. Adding
-- threaded replies would turn a school board into a place to argue.

-- ------------------------------------------------------------------- posts --
alter table public.posts
  add column if not exists pinned boolean not null default false;

-- Free-form, lowercase, no leading '#'. An array rather than a join table:
-- tags are display and filter only, never a thing you can own or moderate.
alter table public.posts
  add column if not exists tags text[] not null default '{}';

-- { "question": text, "options": [{ "id": text, "label": text }] }
alter table public.posts
  add column if not exists poll jsonb;

create index if not exists posts_pinned_idx
  on public.posts (created_at desc) where pinned;

-- ------------------------------------------------------------------- polls --
create table if not exists public.poll_votes (
  post_id   text not null references public.posts (id) on delete cascade,
  user_id   text not null references public.users (id) on delete cascade,
  option_id text not null,
  voted_at  timestamptz not null default now(),
  -- One vote each. Changing your mind updates the row rather than adding one.
  primary key (post_id, user_id)
);

create index if not exists poll_votes_post_idx on public.poll_votes (post_id);

-- ------------------------------------------------------------------ events --
alter table public.events
  add column if not exists club_id text references public.clubs (id) on delete cascade;

alter table public.events
  add column if not exists created_at timestamptz not null default now();

create index if not exists events_club_idx on public.events (club_id, starts_at);

-- ----------------------------------------------------------------- members --
-- Existing rows get the moment the migration runs, which is the best guess
-- available and is only ever used to order an activity list.
alter table public.club_members
  add column if not exists joined_at timestamptz not null default now();

-- --------------------------------------------------------------- resources --
create table if not exists public.club_resources (
  id         text primary key,
  club_id    text not null references public.clubs (id) on delete cascade,
  label      text not null check (char_length(trim(label)) between 1 and 80),
  url        text,
  -- 'link' | 'doc' | 'sheet' | 'folder' — how it is drawn, nothing more.
  kind       text not null default 'link',
  created_by text references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists club_resources_club_idx
  on public.club_resources (club_id, created_at);

-- --------------------------------------------------------------------- RLS --
-- Access is granted by the Auth-backed policies in 0005_auth.sql.
alter table public.poll_votes     enable row level security;
alter table public.club_resources enable row level security;

do $$ begin
  alter publication supabase_realtime add table public.poll_votes;
  alter publication supabase_realtime add table public.club_resources;
exception when duplicate_object then null;
end $$;
