-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again.

create table if not exists public.projects (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  color int not null,
  archived boolean not null default false,
  primary key (user_id, id)
);

-- Weekly goal per project, in minutes. Added after the first release.
alter table public.projects add column if not exists weekly_goal_minutes int;

create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  project_id text not null,
  start_ms bigint not null,
  end_ms bigint,
  note text not null default '',
  primary key (user_id, id)
);

-- Row Level Security: each signed-in user can only see and change their own rows.
alter table public.projects enable row level security;
alter table public.entries enable row level security;

drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own entries" on public.entries;
create policy "own entries" on public.entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Visitors who are not signed in get no access.
revoke all on public.projects, public.entries from anon;
grant select, insert, update, delete on public.projects, public.entries to authenticated;

-- Lets signed-in users delete their own account. Their projects and entries are
-- deleted with it (on delete cascade).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
