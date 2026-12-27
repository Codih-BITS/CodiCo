-- CodiCo's first database migration (issue #5).
-- Creates the five tables and the row-level security (RLS) rules.
-- Run it once in Supabase: SQL Editor > New query > paste > Run.
 
-- ============================================================
-- Tables
-- ============================================================
 
-- A team using CodiCo (for example, Team Codih).
create table public.teams (
  id bigint generated always as identity primary key,
  name text not null,
  -- Aryan's stuck limit for this team, in days (fractions allowed).
  stuck_after_days numeric not null default 3 check (stuck_after_days > 0),
  -- Where the weekly summary is posted. Empty = use the DISCORD_WEBHOOK_URL env var.
  discord_webhook_url text,
  created_at timestamptz not null default now()
);
 
-- Who belongs to which team. user_id is the Supabase user from "Sign in with GitHub".
create table public.team_members (
  team_id bigint not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  github_login text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
 
-- A GitHub repo connected to a team through the CodiCo GitHub App.
create table public.repos (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  github_repo_id bigint not null unique,
  full_name text not null, -- e.g. Codih-BITS/CodiCo
  installation_id bigint, -- the GitHub App installation, used to call GitHub's API
  created_at timestamptz not null default now()
);
 
-- One row per GitHub issue. The status rules and stuck detection read these columns.
create table public.tasks (
  id bigint generated always as identity primary key,
  repo_id bigint not null references public.repos (id) on delete cascade,
  number integer not null, -- the issue number, e.g. 5
  title text not null,
  body text, -- the issue description, holds the "Task steps" checklist
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  labels text[] not null default '{}',
  assignee text, -- GitHub login, null when nobody is assigned
  created_at timestamptz not null, -- when the GitHub issue was created
  assigned_at timestamptz, -- last time someone was assigned
  dropped_at timestamptz, -- last unassign, or branch deleted without merging
  last_activity_at timestamptz, -- last push, PR update or comment
  updated_at timestamptz not null default now(),
  unique (repo_id, number) -- each issue appears once per repo
);
 
-- Raw log of every GitHub webhook, kept for debugging and replays.
create table public.events (
  id bigint generated always as identity primary key,
  delivery_id text not null unique, -- GitHub's X-GitHub-Delivery header, stops duplicates
  event text not null, -- e.g. issues, push, pull_request
  action text, -- e.g. opened, closed
  repo_full_name text,
  payload jsonb not null,
  received_at timestamptz not null default now()
);
 
-- Indexes: make the common lookups fast.
create index on public.team_members (user_id);
create index on public.repos (team_id);
create index on public.tasks (repo_id, status);
 
-- ============================================================
-- Row-level security
-- ============================================================
-- Rule of thumb: a logged-in user can READ the rows of teams they belong to.
-- Nobody writes from the browser: the server writes with the secret key,
-- which skips RLS. events has no policy at all, so only the server can use it.
 
-- "Is the logged-in user a member of this team?"
-- security definer lets it read team_members without triggering team_members'
-- own policy (which would loop forever).
create function public.is_team_member(check_team_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where team_id = check_team_id and user_id = (select auth.uid())
  );
$$;
revoke execute on function public.is_team_member(bigint) from public, anon;
grant execute on function public.is_team_member(bigint) to authenticated;
 
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.repos enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;
 
create policy "Members can see their teams"
  on public.teams for select to authenticated
  using (public.is_team_member(id));
 
create policy "Members can see their teammates"
  on public.team_members for select to authenticated
  using (public.is_team_member(team_id));
 
create policy "Members can see their team's repos"
  on public.repos for select to authenticated
  using (public.is_team_member(team_id));
 
create policy "Members can see their team's tasks"
  on public.tasks for select to authenticated
  using (
    exists (
      select 1 from public.repos
      where repos.id = tasks.repo_id and public.is_team_member(repos.team_id)
    )
  );
 
-- Table permissions: logged-in users may only read (RLS then filters the rows).
revoke all on public.teams, public.team_members, public.repos, public.tasks, public.events
  from anon, authenticated;
grant select on public.teams, public.team_members, public.repos, public.tasks to authenticated;
grant all on public.teams, public.team_members, public.repos, public.tasks, public.events
  to service_role;
 